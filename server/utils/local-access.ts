import {randomBytes,timingSafeEqual} from 'node:crypto'
import type {Subject} from './fixture'
import {tenant} from '../../shared/fixture-ids'
type Event=Parameters<typeof getRequestHeader>[0]
type Role='operator'|'reader'
const origin='http://127.0.0.1:3108'
const cookieName='nuxt-layers-mq-test-session'
const lifetime=8*60*60
const sessions=new Map<string,{role:Role;expiresAt:number}>()
function localDevelopment(event:Event){
 const peer=getRequestIP(event,{xForwardedFor:false})
 return process.env.NODE_ENV==='development'&&getRequestHeader(event,'host')===new URL(origin).host&&(!peer||['127.0.0.1','::1','::ffff:127.0.0.1'].includes(peer))
}
function sameOrigin(event:Event){
 const site=getRequestHeader(event,'sec-fetch-site')
 return getRequestHeader(event,'origin')===origin&&(!site||site==='same-origin')
}
function deny():never{throw createError({statusCode:403,statusMessage:'Fixture access denied'})}
function cookieSession(event:Event){
 const id=getCookie(event,cookieName)
 if(!id||!/^[a-f0-9]{64}$/.test(id))return null
 const session=sessions.get(id)
 if(!session)return null
 if(Date.now()>=session.expiresAt){sessions.delete(id);return null}
 return {id,session}
}
export function requireLocalSessionMutation(event:Event){
 if(!localDevelopment(event)||!sameOrigin(event))deny()
}
export function createLocalSession(event:Event,role:unknown){
 requireLocalSessionMutation(event)
 if(role!=='operator'&&role!=='reader')throw createError({statusCode:400,statusMessage:'Invalid fixture role'})
 // Synthetic local identities are selectable only in the loopback development host.
 const now=Date.now()
 for(const [id,session] of sessions)if(session.expiresAt<=now)sessions.delete(id)
 const previous=cookieSession(event)
 if(previous)sessions.delete(previous.id)
 if(sessions.size>=256)throw createError({statusCode:503,statusMessage:'Local fixture session capacity'})
 const id=randomBytes(32).toString('hex')
 sessions.set(id,{role,expiresAt:now+lifetime*1000})
 setCookie(event,cookieName,id,{httpOnly:true,sameSite:'strict',path:'/',maxAge:lifetime})
 return {role,tenantId:tenant,canControl:role==='operator',synthetic:true}
}
export function endLocalSession(event:Event){
 requireLocalSessionMutation(event)
 const current=cookieSession(event)
 if(current)sessions.delete(current.id)
 deleteCookie(event,cookieName,{httpOnly:true,sameSite:'strict',path:'/'})
}
export function localSubject(event:Event):Subject{
 if(!localDevelopment(event))deny()
 const key=getRequestHeader(event,'authorization')
 // Explicit invalid credentials never fall through to a valid cookie.
 if(key!==undefined){
  const equal=(token:string|undefined)=>!!token&&/^[a-f0-9]{64}$/.test(token)&&/^Bearer [a-f0-9]{64}$/.test(key)&&timingSafeEqual(Buffer.from(key),Buffer.from('Bearer '+token))
  if(equal(process.env.MQ_TEST_OPERATOR_TOKEN))return {role:'operator',tenantId:tenant}
  if(equal(process.env.MQ_TEST_READER_TOKEN))return {role:'reader',tenantId:tenant}
  deny()
 }
 if(!['GET','HEAD','OPTIONS'].includes(getMethod(event))&&!sameOrigin(event))deny()
 const current=cookieSession(event)
 if(!current)deny()
 return {role:current.session.role,tenantId:tenant}
}
