<script setup lang="ts">
import { MessageQueueOperations as Operations } from '#components'
const session = ref<{role:string;tenantId:string;canControl:boolean}|null>(null)
const sessionState = ref<'loading'|'denied'|'unavailable'|'ready'>('loading')
onMounted(async()=>{
 try{session.value=await $fetch<{role:string;tenantId:string;canControl:boolean}>('/api/mq/session');sessionState.value='ready'}
 catch(e){sessionState.value=(e as {statusCode?:number}).statusCode===403?'denied':'unavailable'}
})
type Kind='health'|'subscriptions'|'deliveries'|'attempts'|'custody'|'controls'|'administration'
type Result={state:string;items?:readonly Record<string,unknown>[];observedAt?:{instant:string};nextCursor?:string|null}
async function load(kind:Kind,cursor:string|null):Promise<Result>{
 try{return await $fetch<Result>('/api/mq/history',{query:{kind,...(cursor?{cursor}:{})}})}
 catch(e){return {state:(e as {statusCode?:number}).statusCode===403?'refused':'unavailable'}}
}
async function control(request:Record<string,unknown>){
 try{return await $fetch<{state:string;auditState?:string}>('/api/mq/control',{method:'POST',body:request})}
 catch(e){return {state:(e as {statusCode?:number}).statusCode===403?'refused':'unknown'}}
}
const replay=(targetId:string,reason:string,requestId:string)=>control({action:'replay',targetId,reason,requestId})
</script>
<template>
 <div class="bg-fill-floor-default text-pen-floor-default min-h-screen p-step-lg">
  <p>Independent acceptance — synthetic local identity and Clock evidence only.</p>
  <div v-if="sessionState==='loading'" role="status">Checking local fixture access…</div>
  <section v-else-if="sessionState!=='ready'" class="mt-step-lg max-w-2xl rounded-control border border-edge-base-default bg-fill-base-default p-step-lg text-pen-base-default">
   <h1 class="text-title font-semibold">Message Queue</h1>
   <p role="status">{{ sessionState==='denied' ? 'Access denied — an authorised local fixture session is required.' : 'Local fixture access could not be verified.' }}</p>
   <p class="mt-step-sm">With the development server running, open the authenticated browser using <code>pnpm dev:browser operator</code> or <code>pnpm dev:browser reader</code>.</p>
  </section>
  <template v-else-if="session">
   <p class="mt-step-sm text-caption">Fixture role: {{ session.role }} · Tenant: {{ session.tenantId }}</p>
   <Operations :load="load" :replay="session.canControl ? replay : undefined" :control="session.canControl ? control : undefined" />
  </template>
 </div>
</template>
