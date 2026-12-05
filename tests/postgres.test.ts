import test from 'node:test'
import assert from 'node:assert/strict'
import {execFile} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {qualifiedClock} from '../server/utils/qualified-clock.ts'
import {createFixture,operator,worker} from '../server/utils/fixture.ts'
import {tenant} from '../shared/fixture-ids.ts'
test('independent durable source, custody, two consumer effects and scope isolation',async()=>{
 const f=createFixture()
 try{
  const reading=await qualifiedClock.now();assert.ok(reading,'Infrastructure UTC must be qualified')
  assert.match(reading.evidenceId,/^desktop-utc-v2:sha256:[a-f0-9]{64}$/)
  await f.subscribe('fixture-a');await f.subscribe('fixture-b')
  const rolled=await f.createSource(undefined,false)
  assert.deepEqual(await f.queue.handoff(worker,f.outbox(rolled.event.eventId)),{state:'empty'})
  const claim=await f.createSource(),id=claim.event.eventId
  const first=await f.queue.handoff(worker,f.outbox(id,true))
  assert.equal(first.state,'source-checkpoint-pending')
  if(first.state!=='source-checkpoint-pending')assert.fail()
  const second=await f.queue.handoff(worker,f.outbox(id))
  assert.deepEqual(second,first.receipt)
  assert.deepEqual(await f.queue.handoff(worker,f.outbox(id)),{state:'empty'})
  assert.match(claim.event.occurredAt.evidenceId,/^desktop-utc-v2:sha256:[a-f0-9]{64}$/)
  const deadline=performance.now()+15000
  let counts=[0,0]
  do{
   await f.queue.dispatchOne(worker)
   counts=await Promise.all([f.a.query('SELECT count(*)::int AS n FROM mq_test_consumer_a.intake WHERE event_id=$1',[id]),f.b.query('SELECT count(*)::int AS n FROM mq_test_consumer_b.intake WHERE event_id=$1',[id])].map(async p=>(await p).rows[0].n as number))
   if(counts.every(n=>n===1))break
   await new Promise(r=>setTimeout(r,250))
  }while(performance.now()<deadline)
  assert.deepEqual(counts,[1,1])
  const h=await f.queue.history(operator,tenant,'deliveries',null,100)
  assert.equal(h.state,'available')
  if(h.state!=='available')assert.fail()
  assert.match(h.observedAt.evidenceId,/^desktop-utc-v2:sha256:[a-f0-9]{64}$/)
  const rows=h.items.filter(x=>x.eventId===id)
  assert.equal(rows.length,2);assert.ok(rows.every(x=>x.state==='acknowledged'&&!('payload' in x)&&typeof x.clockEvidence==='string'&&/^desktop-utc-v2:sha256:[a-f0-9]{64}$/.test(x.clockEvidence)))
  assert.notEqual(rows[0]?.deliveryId,rows[1]?.deliveryId)
  assert.deepEqual(await f.queue.history(operator,'other-tenant','deliveries'),{state:'refused'})
  assert.deepEqual(await f.queue.history({role:'outsider',tenantId:tenant},tenant,'deliveries'),{state:'refused'})
  for(const [pool,sql] of [[f.source,'SELECT * FROM message_queue.custody'],[f.a,'SELECT * FROM mq_test_consumer_b.intake'],[f.b,'SELECT * FROM mq_test_producer.outbox'],[f.mq,'SELECT * FROM pgmq.q_nl_message_queue_delivery']] as const){
   await assert.rejects(pool.query(sql),{code:'42501'})
  }
 }finally{await f.close()}
})

test('abrupt worker exit after independent commit recovers the same delivery without duplicate effect',{timeout:100000},async()=>{
 const f=createFixture()
 try{
  await f.subscribe('fixture-a');await f.subscribe('fixture-b')
  const claim=await f.createSource(),id=claim.event.eventId
  assert.equal((await f.queue.handoff(worker,f.outbox(id))).state,'accepted')
  const deliveryRows=async()=>{
   const h=await f.queue.queryHistory(operator,tenant,'deliveries',null,{search:id},100)
   assert.equal(h.state,'available')
   if(h.state!=='available')assert.fail()
   return h.items.filter(x=>x.eventId===id)
  }
  const effects=async()=>Promise.all([
   f.a.query('SELECT count(*)::int AS n FROM mq_test_consumer_a.intake WHERE event_id=$1',[id]),
   f.b.query('SELECT count(*)::int AS n FROM mq_test_consumer_b.intake WHERE event_id=$1',[id])
  ].map(async p=>(await p).rows[0].n as number))
  // Separate OS process; exit bypasses finally, pool shutdown and transport finish.
  await new Promise<void>((resolve,reject)=>{
   execFile(process.execPath,['--import','tsx',fileURLToPath(new URL('./support/interrupted-worker.ts',import.meta.url)),id],{timeout:25000},error=>{
    if(error?.code===73)resolve()
    else reject(new Error('Worker did not interrupt at the committed-intake boundary: '+String(error?.code??'normal exit')))
   })
  })
  const initial=await deliveryRows()
  assert.equal(initial.length,2)
  const interrupted=initial.find(x=>x.state==='leased')
  assert.ok(interrupted,'Interrupted attempt must remain leased, not acknowledged')
  assert.equal(initial.filter(x=>x.state==='leased').length,1)
  assert.deepEqual((await effects()).sort(),[0,1])
  const deliveryId=String(interrupted.deliveryId)
  const deadline=performance.now()+65000
  let rows=initial
  do{
   await f.queue.dispatchOne(worker)
   rows=await deliveryRows()
   if(rows.length===2&&rows.every(x=>x.state==='acknowledged'))break
   await new Promise(r=>setTimeout(r,250))
  }while(performance.now()<deadline)
  assert.equal(rows.length,2)
  assert.ok(rows.every(x=>x.state==='acknowledged'),'Both original deliveries must recover')
  assert.deepEqual(await effects(),[1,1])
  assert.deepEqual(rows.map(x=>x.deliveryId).sort(),initial.map(x=>x.deliveryId).sort())
  const h=await f.queue.queryHistory(operator,tenant,'attempts',null,{search:deliveryId},100)
  assert.equal(h.state,'available')
  if(h.state!=='available')assert.fail()
  const attempts=h.items.filter(x=>x.deliveryId===deliveryId).sort((a,b)=>Number(a.ordinal)-Number(b.ordinal))
  assert.ok(attempts.length>=2)
  assert.equal(attempts[0]?.outcome,'unknown')
  assert.equal(attempts.at(-1)?.outcome,'acknowledged')
  assert.notEqual(attempts[0]?.attemptId,attempts.at(-1)?.attemptId)
  assert.match(String(attempts[0]?.finishEvidence),/^desktop-utc-v2:sha256:[a-f0-9]{64}$/)
 }finally{await f.close()}
})

test('lost custody and acknowledgement responses reconcile against committed PostgreSQL state',{timeout:45000},async()=>{
 let eventId='',deliveryId='',lostCustody=false,lostFinish=false
 const f=createFixture(undefined,(statement,values)=>{
  if(!lostCustody&&eventId&&statement.includes('message_queue.accept_committed(')&&JSON.parse(String(values[0])).event.eventId===eventId){
   lostCustody=true;throw Error('fixture lost committed custody response')
  }
  if(!lostFinish&&deliveryId&&statement.includes('message_queue.finish_attempt(')&&values[0]===deliveryId){
   lostFinish=true;throw Error('fixture lost committed acknowledgement response')
  }
 })
 try{
  await f.subscribe('fixture-a');await f.subscribe('fixture-b')
  const claim=await f.createSource();eventId=claim.event.eventId
  assert.equal((await f.queue.handoff(worker,f.outbox(eventId))).state,'unknown')
  assert.ok(lostCustody)
  assert.equal((await f.source.query('SELECT receipt FROM mq_test_producer.outbox WHERE event_id=$1',[eventId])).rows[0]?.receipt,null)
  const h=await f.queue.queryHistory(operator,tenant,'custody',null,{search:eventId},100)
  assert.equal(h.state,'available')
  if(h.state!=='available')assert.fail()
  const custody=h.items.filter(x=>x.eventId===eventId)
  assert.equal(custody.length,1)
  const reconciled=await f.queue.handoff(worker,f.outbox(eventId))
  assert.equal(reconciled.state,'accepted')
  if(reconciled.state!=='accepted')assert.fail()
  assert.equal(reconciled.transportId,custody[0]?.transportId)
  assert.deepEqual(await f.queue.handoff(worker,f.outbox(eventId)),{state:'empty'})
  const rows=async()=>{
   const h=await f.queue.queryHistory(operator,tenant,'deliveries',null,{search:eventId},100)
   assert.equal(h.state,'available')
   if(h.state!=='available')assert.fail()
   return h.items.filter(x=>x.eventId===eventId)
  }
  const initial=await rows()
  assert.equal(initial.length,2)
  deliveryId=String(initial[0]?.deliveryId)
  let observedUnknown=false
  const deadline=performance.now()+15000
  do{
   const wasLost=lostFinish
   const result=await f.queue.dispatchOne(worker)
   if(!wasLost&&lostFinish){
    assert.equal(result.state,'unknown')
    observedUnknown=true
    assert.equal((await rows()).find(x=>x.deliveryId===deliveryId)?.state,'acknowledged')
   }
   if((await rows()).every(x=>x.state==='acknowledged'))break
   await new Promise(r=>setTimeout(r,100))
  }while(performance.now()<deadline)
  assert.ok(lostFinish&&observedUnknown,'Lost response must not be reported as successful acknowledgement')
  const final=await rows()
  assert.equal(final.length,2)
  assert.ok(final.every(x=>x.state==='acknowledged'&&x.attempts===1))
  for(const [pool,schema] of [[f.a,'mq_test_consumer_a'],[f.b,'mq_test_consumer_b']] as const){
   assert.equal((await pool.query(`SELECT count(*)::int AS n FROM ${schema}.intake WHERE event_id=$1`,[eventId])).rows[0]?.n,1)
  }
 }finally{await f.close()}
})
