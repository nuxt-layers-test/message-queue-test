import { chromium } from '@playwright/test'
process.loadEnvFile('.env.mq-test')
const role=process.argv[2]??'operator'
const mode=process.argv[3]??'light'
if(!['operator','reader','anonymous'].includes(role)||!['light','dark'].includes(mode))throw Error('Usage: pnpm dev:browser [operator|reader|anonymous] [light|dark]')
const origin='http://127.0.0.1:3108'
const token=role==='operator'?process.env.MQ_TEST_OPERATOR_TOKEN:role==='reader'?process.env.MQ_TEST_READER_TOKEN:undefined
if(role!=='anonymous'&&(!token||!/^[a-f0-9]{64}$/.test(token)))throw Error('Local fixture token unavailable')
const browser=await chromium.launch({headless:false})
try{
 const context=await browser.newContext({colorScheme:mode,serviceWorkers:'block'})
 await context.route('**/*',async route=>{
  const url=new URL(route.request().url())
  if(url.origin!==origin){await route.abort();return}
  const headers={...route.request().headers()}
  delete headers.authorization
  if(token&&url.pathname.startsWith('/api/mq/'))headers.authorization='Bearer '+token
  await route.continue({headers})
 })
 const page=await context.newPage()
 await page.goto(origin)
 console.log('Local Message Queue browser: '+role+' / '+mode+'. Close the window to exit.')
 await new Promise(resolve=>{browser.once('disconnected',resolve);page.once('close',resolve)})
}finally{await browser.close()}
