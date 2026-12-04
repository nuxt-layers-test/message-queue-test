import {defineConfig} from '@playwright/test'
const token=process.env.MQ_TEST_OPERATOR_TOKEN
if(!token||!/^[a-f0-9]{64}$/.test(token))throw Error('Local fixture token required')
export default defineConfig({testDir:'./tests/browser',workers:1,fullyParallel:false,retries:0,reporter:'list',use:{baseURL:'http://127.0.0.1:3108',browserName:'chromium',extraHTTPHeaders:{authorization:'Bearer '+token},trace:'off',screenshot:'only-on-failure'},projects:[{name:'light',use:{colorScheme:'light'}},{name:'dark',use:{colorScheme:'dark'}}]})
