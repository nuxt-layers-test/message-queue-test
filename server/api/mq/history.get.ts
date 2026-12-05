import {createFixture} from '../../utils/fixture'
import {localSubject} from '../../utils/local-access'
import type {HistoryKind,QueryKind} from '@nuxt-layers/message-queue/server'
export default defineEventHandler(async event=>{
 setResponseHeader(event,'Cache-Control','no-store')
 const subject=localSubject(event)
 const q=getQuery(event)
 const kind=typeof q.kind==='string'?q.kind:'health'
 const kinds=['overview','health','subscriptions','deliveries','attempts','custody','controls','administration']
 if(!kinds.includes(kind)||Object.keys(q).some(k=>!['kind','cursor','search','state'].includes(k))||[q.cursor,q.search,q.state].some(v=>v!==undefined&&typeof v!=='string')||typeof q.search==='string'&&q.search.length>256)throw createError({statusCode:400,statusMessage:'Invalid query'})
 const f=createFixture()
 try{const cursor=typeof q.cursor==='string'?q.cursor:null;return kind==='health'?await f.queue.history(subject,subject.tenantId,kind as HistoryKind,cursor,50):await f.queue.queryHistory(subject,subject.tenantId,kind as QueryKind,cursor,{search:typeof q.search==='string'?q.search:'',state:typeof q.state==='string'?q.state:''},50)}
 finally{await f.close()}
})
