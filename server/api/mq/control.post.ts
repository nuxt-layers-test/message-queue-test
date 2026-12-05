import {createFixture} from '../../utils/fixture'
import {localSubject} from '../../utils/local-access'
import type {Control} from '@nuxt-layers/message-queue/server'
export default defineEventHandler(async event=>{
 setResponseHeader(event,'Cache-Control','no-store')
 const subject=localSubject(event)
 if(subject.role!=='operator'||getRequestHeader(event,'origin')!=='http://127.0.0.1:3108'||!getRequestHeader(event,'content-type')?.startsWith('application/json'))throw createError({statusCode:403,statusMessage:'Control denied'})
 const length=Number(getRequestHeader(event,'content-length')??'0')
 if(!Number.isSafeInteger(length)||length<1||length>16384)throw createError({statusCode:413,statusMessage:'Invalid request size'})
 const body=await readBody<Record<string,unknown>>(event)
 if(!body||typeof body!=='object'||Array.isArray(body))throw createError({statusCode:400,statusMessage:'Invalid command'})
 const allowed=['action','targetId','requestId','reason','expectedRevision','consumerId','producerId','eventType','schemaVersion','classification']
 if(Object.keys(body).some(k=>!allowed.includes(k)))throw createError({statusCode:400,statusMessage:'Invalid command fields'})
 if(!['subscription-put','subscription-revoke','replay','dispatch-pause','dispatch-resume'].includes(String(body.action)))throw createError({statusCode:403,statusMessage:'Control denied'})
 const request={...body,tenantId:subject.tenantId,actorId:'fixture-operator',policyRevision:'fixture-v1'} as Control
 const f=createFixture()
 try{return await f.queue.control(subject,request)}finally{await f.close()}
})
