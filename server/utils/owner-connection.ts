import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import pg from 'pg'
import {owners,type Owner} from '../../shared/fixture-ids'
export function ownerPool(owner:Owner,role:'migration'|'runtime'|'diagnostic'='runtime'){
 if(!owners.includes(owner)||!process.env.LOCALAPPDATA)throw new Error('Local owner descriptor required')
 const c=JSON.parse(readFileSync(join(process.env.LOCALAPPDATA,'NuxtLayers','development','owners',owner,role+'.json'),'utf8'))
 if(c.schema!==owner||c.user!=='nl_'+owner+'_'+role||c.host!=='127.0.0.1'||c.port!==5432||c.database!=='nuxt_layers'||! /^[a-f0-9]{64}$/.test(c.password))throw new Error('Invalid owner descriptor')
 return new pg.Pool({host:c.host,port:c.port,database:c.database,user:c.user,password:c.password,connectionTimeoutMillis:5000,max:4})
}
