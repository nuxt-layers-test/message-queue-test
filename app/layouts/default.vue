<script setup lang="ts">
const {preference}=useTestColourMode()
</script>
<template>
 <div class="fixture-shell bg-fill-floor-default text-pen-floor-default">
  <header class="fixture-header bg-fill-base-default text-pen-base-default">
   <NuxtLink to="/" class="fixture-brand"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h7v7H3z M14 14h7v7h-7z M10 6h7v8 M17 10v4"/></svg> Nuxt Layers / Acceptance</NuxtLink>
   <label class="fixture-appearance">Appearance <select v-model="preference"><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
  </header>
  <main id="main-content"><slot /></main>
 </div>
</template>
<style scoped>
.fixture-shell{min-height:100dvh;max-width:100%;display:flex;flex-direction:column}.fixture-header{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:.75rem;padding:.75rem 1.25rem;border-bottom:1px solid var(--api-edge-base-default)}.fixture-brand{display:flex;align-items:center;gap:.5rem;font-weight:600;color:inherit;text-decoration:none}.fixture-brand svg{width:1.3rem;height:1.3rem;stroke:currentColor;fill:none;stroke-width:1.5;stroke-linejoin:round}.fixture-appearance{display:flex;align-items:center;gap:.5rem;font-size:.875rem}.fixture-appearance select{min-height:44px;border:1px solid var(--api-edge-input-default);border-radius:.5rem;background:var(--api-fill-input-default);color:var(--api-pen-input-default);padding:.4rem .7rem}.fixture-shell :focus-visible{outline:2px solid var(--api-edge-base-focus);outline-offset:3px}.fixture-shell main{flex:1;min-width:0}
</style>
