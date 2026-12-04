import {randomBytes} from 'node:crypto'
import {writeFileSync,existsSync} from 'node:fs'
const path='.env.mq-test'
if(!existsSync(path)){
 writeFileSync(path,'MQ_TEST_OPERATOR_TOKEN='+randomBytes(32).toString('hex')+'\nMQ_TEST_READER_TOKEN='+randomBytes(32).toString('hex')+'\n',{flag:'wx',mode:0o600})
 console.log('Local fixture token file created; do not share or commit.')
}else console.log('Existing local fixture token file retained.')
