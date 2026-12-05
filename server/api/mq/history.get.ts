import {createFixture} from '../../utils/fixture'
import {localSubject} from '../../utils/local-access'
import type {HistoryKind} from '@nuxt-layers/message-queue/server'
export default defineEventHandler(async event=>{
 setResponseHeader(event,'Cache-Control','no-store')
 const subject=localSubject(event)
 const q=getQuery(event)
 const kind=typeof q.kind==='string'?q.kind:'health'
 const kinds=['overview','health','subscriptions','deliveries','attempts','custody','controls','administration']
 if(!kinds.includes(kind)|| (q.cursor!==undefined&&typeof q.cursor!=='string'))throw createError({statusCode:400,statusMessage:'Invalid query'})
 const f=createFixture()
 try{return await f.queue.history(subject,subject.tenantId,kind as HistoryKind,typeof q.cursor==='string'?q.cursor:null,50)}
 finally{await f.close()}
})
