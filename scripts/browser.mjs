import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const mode=process.argv[2]
const install=mode==='install'||mode==='install-headed'
const interactive=mode==='interactive'
if(!install)process.loadEnvFile('.env.mq-test')
const cli=fileURLToPath(new URL(interactive?'./local-browser.mjs':'../node_modules/@playwright/test/cli.js',import.meta.url))
const args=interactive?process.argv.slice(3):install?['install','chromium',...(mode==='install'?['--only-shell']:[])]:['test',...process.argv.slice(2)]
const child=spawn(process.execPath,[cli,...args],{stdio:'inherit',env:{...process.env,PLAYWRIGHT_BROWSERS_PATH:'0'}})
child.on('error',()=>{process.exitCode=1})
child.on('exit',(code,signal)=>{if(code!==0||signal)process.exitCode=1})
