import {endLocalSession} from '../../utils/local-access'
export default defineEventHandler(event=>{
 setResponseHeader(event,'Cache-Control','no-store')
 endLocalSession(event)
 return {state:'signed-out'}
})
