<script setup lang="ts">
import { MessageQueueOperations as Operations } from '#components'
import type {QueryFilter,NativeExportRequest,ExportResult} from '@nuxt-layers/message-queue/server'
const session = ref<{role:string;tenantId:string;canControl:boolean}|null>(null)
const sessionState = ref<'loading'|'denied'|'unavailable'|'ready'>('loading')
onMounted(async()=>{
 try{session.value=await $fetch<{role:string;tenantId:string;canControl:boolean}>('/api/mq/session');sessionState.value='ready'}
 catch(e){sessionState.value=(e as {statusCode?:number}).statusCode===403?'denied':'unavailable'}
})
type Kind='overview'|'subscriptions'|'deliveries'|'attempts'|'custody'|'controls'|'administration'
type Result={state:string;items?:readonly Record<string,unknown>[];observedAt?:{instant:string;evidenceId?:string};nextCursor?:string|null}
async function load(kind:Kind,cursor:string|null,filter:QueryFilter={}):Promise<Result>{
 try{return await $fetch<Result>('/api/mq/history',{query:{kind,...(cursor?{cursor}:{}),...(filter.search?{search:filter.search}:{}),...(filter.state?{state:filter.state}:{})}})}
 catch(e){return {state:(e as {statusCode?:number}).statusCode===403?'refused':'unavailable'}}
}
async function exportData(request:NativeExportRequest):Promise<ExportResult>{
 try{return await $fetch<ExportResult>('/api/mq/export',{method:'POST',body:request})}
 catch(e){return {state:(e as {statusCode?:number}).statusCode===403?'refused':'unavailable'}}
}
async function control(request:Record<string,unknown>){
 try{return await $fetch<{state:string;auditState?:string}>('/api/mq/control',{method:'POST',body:request})}
 catch(e){return {state:(e as {statusCode?:number}).statusCode===403?'refused':'unknown'}}
}
const replay=(targetId:string,reason:string,requestId:string)=>control({action:'replay',targetId,reason,requestId})
const signOutError=ref('')
async function signOut(){try{await $fetch('/api/mq/session',{method:'DELETE'});window.location.assign('/')}catch{signOutError.value='Sign-out could not be confirmed.'}}
</script>
<template>
 <div class="bg-fill-floor-default text-pen-floor-default p-step-md">
  <div class="fixture-banner"><p>Independent acceptance · synthetic local identity · infrastructure-qualified Clock required</p><template v-if="session"><span>{{ session.role }} · {{ session.tenantId }}</span><button type="button" class="fixture-button" @click="signOut">Sign out</button></template></div><p v-if="signOutError" role="alert">{{ signOutError }}</p>
  <div v-if="sessionState==='loading'" role="status">Checking local fixture access…</div>
  <section v-else-if="sessionState!=='ready'" class="mt-step-lg max-w-2xl rounded-control border border-edge-base-default bg-fill-base-default p-step-lg text-pen-base-default">
   <h1 class="text-title font-semibold">Message Queue</h1>
   <p role="status">{{ sessionState==='denied' ? 'Access denied — an authorised local fixture session is required.' : 'Local fixture access could not be verified.' }}</p>
   <p class="mt-step-sm">Select a local synthetic fixture identity to inspect the operational interface.</p><NuxtLink to="/sign-in" class="fixture-button">Local sign-in</NuxtLink>
  </section>
  <template v-else-if="session">
   <Operations :load="load" :query="load" :export-data="session.role==='operator' ? exportData : undefined" :replay="session.canControl ? replay : undefined" :control="session.canControl ? control : undefined" />
  </template>
 </div>
</template>
<style scoped>
.fixture-banner{display:flex;align-items:center;flex-wrap:wrap;gap:.75rem;padding:.65rem 1rem;border:1px solid var(--api-edge-base-default);background:var(--api-fill-base-default);color:var(--api-pen-base-default);border-radius:.65rem;font-size:.8rem}.fixture-banner p{flex:1;min-width:12rem}.fixture-button{display:inline-flex;align-items:center;min-height:44px;padding:.5rem .8rem;border:1px solid var(--api-edge-base-default);border-radius:.5rem;background:var(--api-fill-base-default);color:var(--api-pen-base-default);text-decoration:none}.fixture-button:focus-visible{outline:2px solid var(--api-edge-base-focus);outline-offset:3px}
</style>
