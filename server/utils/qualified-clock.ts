import {createHash} from 'node:crypto'
import {createRequiredClock} from '@nuxt-layers/clock/core'
import type {QualifiedTime} from '@nuxt-layers/message-queue/core'
import {readDesktopUtc,requiredDesktopUtcProvider} from './desktop-utc.ts'

/** Bind the reading to the exact infrastructure evidence that qualified it. No synthetic fallback. */
export function qualifySnapshot(snapshot:Awaited<ReturnType<typeof readDesktopUtc>>):QualifiedTime|null{
 if(snapshot.status!=='publisher-reports-trusted'||!snapshot.evidence)return null
 try{
  const evidence=snapshot.evidence
  const instant=createRequiredClock(requiredDesktopUtcProvider(evidence)).now()
  const digest=createHash('sha256').update(JSON.stringify(evidence)).digest('hex')
  return {instant,quality:'qualified',evidenceId:'desktop-utc-v2:sha256:'+digest}
 }catch{return null}
}
export const qualifiedClock=Object.freeze({
 async now():Promise<QualifiedTime|null>{
  try{return qualifySnapshot(await readDesktopUtc())}catch{return null}
 }
})
