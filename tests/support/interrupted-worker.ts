// Dedicated local acceptance child. Exit immediately after durable intake, before MQ acknowledgement.
import {createFixture,worker} from '../../server/utils/fixture.ts'
const eventId=process.argv[2]
if(!eventId)process.exit(74)
const f=createFixture((_lease,event)=>{
 if(event.eventId===eventId)process.exit(73)
})
try{
 const deadline=performance.now()+15000
 while(performance.now()<deadline){
  await f.queue.dispatchOne(worker)
  await new Promise(r=>setTimeout(r,100))
 }
 process.exitCode=74
}finally{await f.close()}
