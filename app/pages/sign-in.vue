<script setup lang="ts">
const role=ref<'operator'|'reader'>('operator')
const pending=ref(false)
const error=ref('')
async function signIn(){
 pending.value=true;error.value=''
 try{await $fetch('/api/mq/session',{method:'POST',body:{role:role.value}});window.location.assign('/')}
 catch{error.value='Local sign-in failed. Use the loopback development server.';pending.value=false}
}
</script>
<template>
 <section class="sign-in" aria-labelledby="sign-in-title">
  <p class="kicker">Local acceptance / Synthetic identity</p>
  <h1 id="sign-in-title">Message Queue sign-in</h1>
  <p>Select a local test role. This is a synthetic development fixture, not real IAM authentication.</p>
  <form @submit.prevent="signIn"><label for="fixture-role">Test identity</label><select id="fixture-role" v-model="role"><option value="operator">Operator — read and manage transport</option><option value="reader">Reader — read-only history</option></select><p v-if="error" role="alert">{{ error }}</p><button type="submit" :disabled="pending">{{ pending?'Signing in…':'Sign in' }}</button></form>
  <NuxtLink to="/">Return to acceptance</NuxtLink>
 </section>
</template>
<style scoped>
.sign-in{max-width:34rem;margin:clamp(1rem,6vw,4rem) auto;padding:1.5rem;display:grid;gap:1rem;background:var(--api-fill-base-default);color:var(--api-pen-base-default);border:1px solid var(--api-edge-base-default);border-radius:.75rem}.sign-in h1{font-size:1.5rem;font-weight:650}.kicker{font-size:.75rem;text-transform:uppercase;letter-spacing:.05em}.sign-in form{display:grid;gap:.75rem}.sign-in select,.sign-in button{min-height:44px;padding:.65rem .8rem;border:1px solid var(--api-edge-input-default);border-radius:.5rem;background:var(--api-fill-input-default);color:var(--api-pen-input-default);max-width:100%}.sign-in button{justify-self:start;background:var(--api-fill-primary-default);color:var(--api-pen-primary-default);border-color:var(--api-edge-primary-default);font-weight:600}.sign-in :focus-visible{outline:2px solid var(--api-edge-base-focus);outline-offset:3px}.sign-in a{text-decoration:underline}
@media(max-width:600px){.sign-in{margin:1rem}}
</style>
