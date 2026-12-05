import test from 'node:test'
import assert from 'node:assert/strict'
process.loadEnvFile('.env.mq-test')
const base='http://127.0.0.1:3108'
const token=process.env.MQ_TEST_OPERATOR_TOKEN
const reader=process.env.MQ_TEST_READER_TOKEN
const headers={authorization:'Bearer '+token}
test('anonymous and incorrect token denied',async()=>{
 for(const h of [{},{authorization:'Bearer '+'0'.repeat(64)}])assert.equal((await fetch(base+'/api/mq/history',{headers:h})).status,403)
})
test('operator sees authorised, payload-free qualified history',async()=>{
 const res=await fetch(base+'/api/mq/history?kind=deliveries',{headers})
 assert.equal(res.status,200);assert.equal(res.headers.get('cache-control'),'no-store')
 const body=await res.json();assert.equal(body.state,'available');assert.equal(body.observedAt.quality,'qualified');assert.match(body.observedAt.evidenceId,/^desktop-utc-v2:sha256:[a-f0-9]{64}$/);assert.ok(body.items.every(x=>!('payload' in x)&&!('envelope' in x)))
})
test('reader cannot mutate; cross-origin mutation denied',async()=>{
 const request={method:'POST',body:JSON.stringify({action:'dispatch-pause',targetId:'dispatch',requestId:'fixture-deny',reason:'test',expectedRevision:0})}
 for(const h of [{authorization:'Bearer '+reader,origin:base},{...headers,origin:'http://example.invalid'}]){
  const res=await fetch(base+'/api/mq/control',{...request,headers:{...h,'content-type':'application/json'}});assert.equal(res.status,403)
 }
})
test('browser cannot inject tenant or actor claims',async()=>{
 const res=await fetch(base+'/api/mq/control',{method:'POST',headers:{...headers,origin:base,'content-type':'application/json'},body:JSON.stringify({action:'replay',tenantId:'foreign'})});assert.equal(res.status,400)
})

test('overview returns scoped provider observation and bounded policy without claiming worker health',async()=>{
 const res=await fetch(base+'/api/mq/history?kind=overview',{headers})
 assert.equal(res.status,200)
 const body=await res.json();assert.equal(body.state,'available')
 assert.equal(body.items.length,1)
 const overview=body.items[0]
 for(const key of ['custodyCount','activeSubscriptions','pendingAudit'])assert.match(overview[key],/^\d+$/)
 assert.equal(overview.providerEvidence,'pointer-check-passed')
 assert.match(overview.configurationRevision,/^\d+$/)
 assert.equal(typeof overview.configurationSourceRevision,'string')
 assert.equal(typeof overview.capacityLimits.maxAttempts,'number')
 assert.ok(overview.capacityLimits.maxAttempts<=5)
 assert.equal(typeof overview.dispatchPaused,'boolean')
 assert.equal(typeof overview.deliveryCounts,'object')
})
test('ordinary local reader cookie session, invalid credential precedence and sign-out',async()=>{
 const signIn=await fetch(base+'/api/mq/session',{method:'POST',headers:{origin:base,'content-type':'application/json'},body:JSON.stringify({role:'reader'})})
 assert.equal(signIn.status,200)
 const setCookie=signIn.headers.get('set-cookie');assert.ok(setCookie)
 assert.match(setCookie,/HttpOnly/i);assert.match(setCookie,/SameSite=Strict/i)
 const cookie=setCookie.split(';')[0]
 const session=await fetch(base+'/api/mq/session',{headers:{cookie}})
 assert.equal(session.status,200);assert.equal((await session.json()).canControl,false)
 assert.equal((await fetch(base+'/api/mq/history',{headers:{cookie,authorization:'Bearer '+'0'.repeat(64)}})).status,403)
 assert.equal((await fetch(base+'/api/mq/control',{method:'POST',headers:{cookie,origin:base,'content-type':'application/json'},body:JSON.stringify({action:'dispatch-pause'})})).status,403)
 assert.equal((await fetch(base+'/api/mq/session',{method:'DELETE',headers:{cookie,origin:'http://example.invalid'}})).status,403)
 assert.equal((await fetch(base+'/api/mq/session',{method:'DELETE',headers:{cookie,origin:base}})).status,200)
 assert.equal((await fetch(base+'/api/mq/session',{headers:{cookie}})).status,403)
})
test('cross-origin and invalid-role sign-in denied',async()=>{
 for(const [origin,role,status] of [['http://example.invalid','operator',403],[base,'outsider',400]]){
  const r=await fetch(base+'/api/mq/session',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({role})})
  assert.equal(r.status,status)
 }
})

test('global authorised history filters before pagination',async()=>{
 const res=await fetch(base+'/api/mq/history?kind=deliveries&search=fixture-b&state=acknowledged',{headers})
 assert.equal(res.status,200);const data=await res.json();assert.equal(data.state,'available');assert.ok(data.items.length>0)
 assert.ok(data.items.every(x=>x.consumerId==='fixture-b'&&x.state==='acknowledged'&&!('payload' in x)))
})
test('native export rejects anonymous, reader, cross-origin and forged tenant requests',async()=>{
 const request={kind:'subscriptions',format:'json',scope:'all'}
 const send=(h,body=request)=>fetch(base+'/api/mq/export',{method:'POST',headers:{origin:base,'content-type':'application/json',...h},body:JSON.stringify(body)})
 for(const h of [{},{authorization:'Bearer '+reader},{...headers,origin:'http://example.invalid'}])assert.equal((await send(h)).status,403)
 assert.equal((await send(headers,{...request,tenantId:'other'})).status,400)
})
test('native JSON and CSV exports retain qualified scope and durable release intent',async()=>{
 for(const format of ['json','csv']){
  const r=await fetch(base+'/api/mq/export',{method:'POST',headers:{...headers,origin:base,'content-type':'application/json'},body:JSON.stringify({kind:'subscriptions',format,scope:'matching',filter:{search:'fixture-b'}})})
  assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');const result=await r.json()
  assert.equal(result.state,'available');assert.equal(result.rowCount,1);assert.equal(result.auditState,'pending')
  assert.ok(result.controlId);assert.match(result.content,/fixture-b/);assert.doesNotMatch(result.content,/fixture-a|"payload"/)
  if(format==='json'){const data=JSON.parse(result.content);assert.equal(data.metadata.completeness,'complete');assert.match(data.metadata.clockEvidence,/^desktop-utc-v2:sha256:/);assert.equal(data.items[0].subscriptionId,'fixture-b')}
  const h=await fetch(base+'/api/mq/history?kind=controls&search='+encodeURIComponent(result.controlId),{headers});const evidence=await h.json()
  assert.equal(evidence.items.length,1);assert.equal(evidence.items[0].action,'history-export');assert.equal(evidence.items[0].auditState,'pending')
 }
})
