import {createLocalSession,requireLocalSessionMutation} from '../../utils/local-access'
export default defineEventHandler(async event=>{
 setResponseHeader(event,'Cache-Control','no-store')
 requireLocalSessionMutation(event)
 if(!/^application\/json(?:\s*;|$)/i.test(getRequestHeader(event,'content-type')??''))throw createError({statusCode:400,statusMessage:'JSON required'})
 const length=Number(getRequestHeader(event,'content-length')??'0')
 if(!Number.isSafeInteger(length)||length<1||length>1024)throw createError({statusCode:413,statusMessage:'Invalid session request size'})
 const body=await readBody<{role?:unknown}>(event)
 if(!body||typeof body!=='object'||Object.keys(body).some(k=>k!=='role'))throw createError({statusCode:400,statusMessage:'Invalid session request'})
 return createLocalSession(event,body.role)
})
