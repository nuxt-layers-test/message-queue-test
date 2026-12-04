import test from 'node:test'
import assert from 'node:assert/strict'
import {handoff,type Claim,type QualifiedTime} from '@nuxt-layers/message-queue/core'
import {sourceOutbox} from '@nuxt-layers/message-queue/outbox'
const time:QualifiedTime={instant:'2026-12-03T10:00:00Z',quality:'qualified',evidenceId:'synthetic-test'}
const claim:Claim={checkpoint:'c',commitmentEvidence:'test',event:{tenantId:'tenant',producerId:'producer',eventId:'id',eventType:'fixture.created',schemaVersion:1,resourceId:'resource',resourceRevision:'1',correlationId:'trace',occurredAt:time,classification:'internal',payload:{test:true}}}
test('published handoff retains independent source checkpoint on ambiguous receipt',async()=>{
 let checkpoint=0
 const source=sourceOutbox({claimCommitted:async()=>claim,checkpoint:async()=>{checkpoint++}})
 const result=await handoff(source,{accept:async()=>{throw Error('lost connection')}},{permits:async()=>true},{now:async()=>time})
 assert.equal(result.state,'unknown');assert.equal(checkpoint,0)
 const receipt=await handoff(source,{accept:async()=>({state:'accepted',transportId:'transport',eventId:'id',checkpoint:'c'})},{permits:async()=>true},{now:async()=>time})
 assert.equal(receipt.state,'accepted');assert.equal(checkpoint,1)
})
test('public contract refuses unavailable authority and unqualified clock',async()=>{
 const source=sourceOutbox({claimCommitted:async()=>claim,checkpoint:async()=>assert.fail()})
 const store={accept:async()=>assert.fail()}
 assert.equal((await handoff(source,store,{permits:async()=>{throw Error()}},{now:async()=>time})).state,'refused')
 assert.equal((await handoff(source,store,{permits:async()=>true},{now:async()=>null})).state,'refused')
})
