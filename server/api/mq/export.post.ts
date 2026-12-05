import {createFixture} from '../../utils/fixture'
import {localSubject,requireLocalSessionMutation} from '../../utils/local-access'
import type {NativeExportRequest} from '@nuxt-layers/message-queue/server'
export default defineEventHandler(async event=>{
 setResponseHeader(event,'Cache-Control','no-store')
 setResponseHeader(event,'X-Content-Type-Options','nosniff')
 requireLocalSessionMutation(event)
 const subject=localSubject(event)
 if(subject.role!=='operator')throw createError({statusCode:403,statusMessage:'Export denied'})
 if(!/^application\/json(?:\s*;|$)/i.test(getRequestHeader(event,'content-type')??''))throw createError({statusCode:400,statusMessage:'JSON required'})
 const length=Number(getRequestHeader(event,'content-length')??'0')
 if(!Number.isSafeInteger(length)||length<1||length>4096)throw createError({statusCode:413,statusMessage:'Invalid request size'})
 const body=await readBody<NativeExportRequest>(event)
 if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['kind','format','scope','filter','cursor'].includes(k)))throw createError({statusCode:400,statusMessage:'Invalid export fields'})
 const f=createFixture()
 try{return await f.queue.exportHistory(subject,subject.tenantId,body)}finally{await f.close()}
})
