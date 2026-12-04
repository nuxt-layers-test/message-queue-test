<script setup lang="ts">
import { MessageQueueOperations as Operations } from '#components'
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
  <Operations :load="load" :replay="replay" :control="control" />
 </div>
</template>
