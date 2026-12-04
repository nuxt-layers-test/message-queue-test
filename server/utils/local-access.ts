import {timingSafeEqual} from 'node:crypto'
import type {Subject} from './fixture'
import {tenant} from '../../shared/fixture-ids'
export function localSubject(event:Parameters<typeof getRequestHeader>[0]):Subject{
 const host=getRequestHeader(event,'host')
 if(host!=='127.0.0.1:3108')throw createError({statusCode:403,statusMessage:'Local fixture only'})
 const key=getRequestHeader(event,'authorization')??''
 const equal=(token:string|undefined)=>!!token&&/^[a-f0-9]{64}$/.test(token)&&/^Bearer [a-f0-9]{64}$/.test(key)&&timingSafeEqual(Buffer.from(key),Buffer.from('Bearer '+token))
 if(equal(process.env.MQ_TEST_OPERATOR_TOKEN))return {role:'operator',tenantId:tenant}
 if(equal(process.env.MQ_TEST_READER_TOKEN))return {role:'reader',tenantId:tenant}
 throw createError({statusCode:403,statusMessage:'Fixture access denied'})
}
