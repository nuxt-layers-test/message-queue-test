import { localSubject } from '../../utils/local-access'
export default defineEventHandler(event=>{
 setResponseHeader(event,'Cache-Control','no-store')
 const subject=localSubject(event)
 return {role:subject.role,tenantId:subject.tenantId,canControl:subject.role==='operator'}
})
