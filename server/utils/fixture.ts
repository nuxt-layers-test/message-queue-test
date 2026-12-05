import {randomUUID} from 'node:crypto'
import {qualifiedClock} from './qualified-clock.ts'
import {composeMessageQueue,type Claim,type Accepted,type RuntimeSql,type Envelope,type Lease,type Control} from '@nuxt-layers/message-queue/server'
import {sourceOutbox} from '@nuxt-layers/message-queue/outbox'
import {ownerPool} from './owner-connection'
import {tenant,producer,consumerIds} from '../../shared/fixture-ids'
export type Subject = {role:'operator'|'reader'|'outsider'|'worker';tenantId:string}
export const operator:Subject={role:'operator',tenantId:tenant}
export const worker:Subject={role:'worker',tenantId:tenant}
/** Test-only interruption hook; production consumers do not receive this hook. */
export function createFixture(afterIntake?:(lease:Lease,event:Envelope)=>void,afterCommit?:(statement:string,values:readonly unknown[])=>void){
 const mq=ownerPool('message_queue'),source=ownerPool('mq_test_producer'),a=ownerPool('mq_test_consumer_a'),b=ownerPool('mq_test_consumer_b')
 const sql:RuntimeSql={async query(statement,values){const r=await mq.query(statement,[...values]);afterCommit?.(statement,values);return {rows:r.rows}}}
 const allowed=(s:Subject,t:string)=>s.tenantId===tenant&&t===tenant&&s.role!=='outsider'
 const committed=async(claim:Claim)=>{
  const row=await source.query('SELECT claim=$2::jsonb AS exact FROM mq_test_producer.outbox WHERE event_id=$1',[claim.event.eventId,JSON.stringify(claim)])
  return row.rows[0]?.exact===true
 }
 const queue=composeMessageQueue<Subject>({sql,clock:qualifiedClock,intake:s=>({permits:async claim=>allowed(s,claim.event.tenantId)&&s.role==='worker'&&claim.event.producerId===producer&&claim.event.eventType==='fixture.created'&&claim.event.schemaVersion===1&&claim.event.classification==='internal'&&await committed(claim)}),authority:{
  dispatch:async(s,l)=>s.role==='worker'&&allowed(s,l.tenantId)&&consumerIds.some(id=>id===l.consumerId),
  history:async(s,t)=>allowed(s,t),
  exportHistory:async(s,t)=>s.role==='operator'&&allowed(s,t)?{actorId:'fixture-operator',policyRevision:'fixture-v1'}:null,
  control:async(s,c)=>s.role==='operator'&&allowed(s,c.tenantId)&&c.actorId==='fixture-operator'&&c.policyRevision==='fixture-v1'&&(c.action!=='subscription-put'||consumerIds.some(id=>id===c.consumerId)&&c.producerId===producer&&c.eventType==='fixture.created'&&c.schemaVersion===1&&c.classification==='internal')
 },consumers:{resolve:async(l:Lease)=>{
  const pool=l.consumerId==='fixture-a'?a:l.consumerId==='fixture-b'?b:null
  const schema=l.consumerId==='fixture-a'?'mq_test_consumer_a':'mq_test_consumer_b'
  if(!pool)return null
  return {receive:async(_lease:Lease,event:Envelope)=>{
   const client=await pool.connect()
   try{
    await client.query('BEGIN')
    await client.query(`INSERT INTO ${schema}.intake(tenant_id,producer_id,event_id,envelope) VALUES($1,$2,$3,$4::jsonb) ON CONFLICT DO NOTHING`,[event.tenantId,event.producerId,event.eventId,JSON.stringify(event)])
    const r=await client.query(`SELECT envelope=$4::jsonb AS exact FROM ${schema}.intake WHERE tenant_id=$1 AND producer_id=$2 AND event_id=$3`,[event.tenantId,event.producerId,event.eventId,JSON.stringify(event)])
    if(r.rows[0]?.exact!==true){await client.query('ROLLBACK');return 'quarantined'}
    await client.query('COMMIT');afterIntake?.(_lease,event);return 'acknowledged'
   }catch{await client.query('ROLLBACK');return 'unknown'}finally{client.release()}
  }}
 }}})
 async function claimFor(eventId:string):Promise<Claim>{const occurredAt=await qualifiedClock.now();if(!occurredAt)throw Error('Current infrastructure UTC qualification required before source commit');return {checkpoint:eventId,commitmentEvidence:'fixture:'+eventId,event:{tenantId:tenant,producerId:producer,eventId,eventType:'fixture.created',schemaVersion:1,resourceId:eventId,resourceRevision:'1',correlationId:eventId,occurredAt,classification:'internal',payload:{value:'synthetic'}}}}
 async function createSource(eventId=randomUUID(),commit=true){
  const claim=await claimFor(eventId),client=await source.connect()
  try{
   await client.query('BEGIN')
   await client.query('INSERT INTO mq_test_producer.business_record VALUES($1,$2::jsonb)',[eventId,JSON.stringify(claim.event.payload)])
   await client.query('INSERT INTO mq_test_producer.outbox(event_id,claim) VALUES($1,$2::jsonb)',[eventId,JSON.stringify(claim)])
   await client.query(commit?'COMMIT':'ROLLBACK')
   return claim
  }catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}
 }
 function outbox(eventId:string,failCheckpoint=false){
  return sourceOutbox({claimCommitted:async()=>{const r=await source.query('SELECT claim FROM mq_test_producer.outbox WHERE event_id=$1 AND receipt IS NULL',[eventId]);return r.rows[0]?.claim??null},checkpoint:async(claim:Claim,receipt:Accepted)=>{
   if(failCheckpoint)throw Error('fixture checkpoint interruption')
   const r=await source.query('UPDATE mq_test_producer.outbox SET receipt=$2::jsonb WHERE event_id=$1 AND claim=$3::jsonb AND (receipt IS NULL OR receipt=$2::jsonb)',[eventId,JSON.stringify(receipt),JSON.stringify(claim)])
   if(r.rowCount!==1)throw Error('checkpoint conflict')
  }})
 }
 async function subscribe(id:typeof consumerIds[number]){
  const h=await queue.history(operator,tenant,'subscriptions',null,100)
  if(h.state!=='available')throw Error('subscription history unavailable')
  const old=h.items.find(x=>x.subscriptionId===id)
  if(old?.active===true&&old.consumerId===id&&old.producerId===producer&&old.eventType==='fixture.created'&&old.schemaVersion===1&&old.classification==='internal')return
  const request:Control={tenantId:tenant,actorId:'fixture-operator',requestId:randomUUID(),targetId:id,reason:'independent acceptance fixture',policyRevision:'fixture-v1',action:'subscription-put',expectedRevision:Number(old?.revision??0),consumerId:id,producerId:producer,eventType:'fixture.created',schemaVersion:1,classification:'internal'}
  const result=await queue.control(operator,request)
  if(result.state!=='committed')throw Error('subscription control failed')
 }
 return {queue,mq,source,a,b,createSource,outbox,subscribe,close:async()=>{await Promise.all([mq.end(),source.end(),a.end(),b.end()])}}
}
