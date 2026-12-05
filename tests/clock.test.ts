import test from 'node:test'
import assert from 'node:assert/strict'
import {hostname} from 'node:os'
import {createHash} from 'node:crypto'
import {parseDesktopUtc} from '../server/utils/desktop-utc.ts'
import {qualifySnapshot} from '../server/utils/qualified-clock.ts'
import policy from '../server/utils/desktop-utc-policy.json'

function evidence(){
 const now=Date.now()
 return parseDesktopUtc({
 schemaVersion:1,environment:'docker-desktop-development',hostIdentity:hostname(),
 desiredPolicyRevision:policy.revision,appliedPolicyRevision:policy.revision,
 requestedSources:policy.windowsPeers,requestedWitnessSources:policy.ntsPeers,
 appliedSource:policy.windowsPeers[0],witnessSource:policy.ntsPeers[0],
 nativeAuthentication:'unverified',witnessAuthentication:'nts',state:'synchronised',reason:'test-only',
 observedAt:new Date(now-1000).toISOString(),validUntil:new Date(now+10000).toISOString(),
 lastTrustedSynchronisation:new Date(now-1000).toISOString(),nativeAgeSeconds:1,ageSeconds:1,
 offsetMilliseconds:0,containerOffsetMilliseconds:0,uncertaintyMilliseconds:1,
 driftPpm:0,skewPpm:1,leapPolicy:'unsmeared-utc',trusted:true,
 })
}
test('Clock reading is qualified by the exact infrastructure evidence snapshot',()=>{
 const e=evidence()
 const before=Date.now()
 const reading=qualifySnapshot({status:'publisher-reports-trusted',evidence:e})
 assert.ok(reading)
 assert.equal(reading.quality,'qualified')
 assert.equal(reading.evidenceId,'desktop-utc-v2:sha256:'+createHash('sha256').update(JSON.stringify(e)).digest('hex'))
 assert.ok(Date.parse(reading.instant)>=before&&Date.parse(reading.instant)<=Date.now())
})
test('absent, stale, foreign, unauthenticated and degraded evidence fails closed',()=>{
 assert.equal(qualifySnapshot({status:'unavailable',evidence:null}),null)
 assert.equal(qualifySnapshot({status:'not-currently-trusted',evidence:evidence()}),null)
 for(const e of [
 {...evidence(),validUntil:new Date(Date.now()-1).toISOString()},
 {...evidence(),hostIdentity:'foreign-host'},
 {...evidence(),witnessAuthentication:'unverified' as const},
 {...evidence(),state:'degraded' as const},
 {...evidence(),appliedPolicyRevision:'obsolete'},
 {...evidence(),offsetMilliseconds:policy.maxOffsetMilliseconds+1},
 ])assert.equal(qualifySnapshot({status:'publisher-reports-trusted',evidence:e}),null)
})
