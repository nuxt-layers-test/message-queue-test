import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const install=process.argv[2]==='install'
if(!install)process.loadEnvFile('.env.mq-test')
const cli=fileURLToPath(new URL('../node_modules/@playwright/test/cli.js',import.meta.url))
const child=spawn(process.execPath,[cli,...(install?['install','chromium','--only-shell']:['test',...process.argv.slice(2)])],{stdio:'inherit',env:{...process.env,PLAYWRIGHT_BROWSERS_PATH:'0'}})
child.on('error',()=>{process.exitCode=1})
child.on('exit',(code,signal)=>{if(code!==0||signal)process.exitCode=1})
