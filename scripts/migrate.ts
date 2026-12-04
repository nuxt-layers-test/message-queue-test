import {ownerPool} from '../server/utils/owner-connection.ts'
import {owners} from '../shared/fixture-ids.ts'
for(const owner of owners.slice(1)){
 const p=ownerPool(owner,'migration')
 try{
  const client=await p.connect()
  try{
   await client.query('BEGIN')
   const schema=owner // closed constant list, never request input
   if(owner==='mq_test_producer'){
    await client.query(`CREATE TABLE IF NOT EXISTS ${schema}.business_record(id text PRIMARY KEY,body jsonb NOT NULL);
      CREATE TABLE IF NOT EXISTS ${schema}.outbox(event_id text PRIMARY KEY REFERENCES ${schema}.business_record(id),claim jsonb NOT NULL,receipt jsonb);
      GRANT SELECT,INSERT ON ${schema}.business_record TO nl_${schema}_runtime;
      GRANT SELECT,INSERT,UPDATE(receipt) ON ${schema}.outbox TO nl_${schema}_runtime;`)
   }else{
    await client.query(`CREATE TABLE IF NOT EXISTS ${schema}.intake(tenant_id text NOT NULL,producer_id text NOT NULL,event_id text NOT NULL,envelope jsonb NOT NULL,PRIMARY KEY(tenant_id,producer_id,event_id));
      GRANT SELECT,INSERT ON ${schema}.intake TO nl_${schema}_runtime;`)
   }
   await client.query('COMMIT')
  }catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}
 }finally{await p.end()}
}
console.log('Independent fixture migrations applied. MQ provider migrations must already be applied separately.')
