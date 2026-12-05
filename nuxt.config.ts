// Independent local-only acceptance host; no public deployment.
export default defineNuxtConfig({
 compatibilityDate:'2025-07-15',
 extends:['@nuxt-layers/theme-manager','@nuxt-layers/message-queue'],
 // Clock's public headless export is TypeScript source, not precompiled JavaScript.
 // Transpile it in the host's Nuxt/Nitro build without adding Clock presentation.
 build:{transpile:['@nuxt-layers/clock']},
 devtools:{enabled:false},
 devServer:{host:'127.0.0.1',port:3108},
 app:{head:{title:'Message Queue acceptance',htmlAttrs:{lang:'en-GB'}}},
 routeRules:{'/':{ssr:false}},
  // Nuxt's serial builders add the legacy option after assembling Vite configuration.
  // Vite's mutable config hook runs before resolution and deprecation diagnostics.
  vite: {
    plugins: [{
      name: 'test-host-css-sourcemap-compatibility',
      enforce: 'pre',
      config(config) {
        const legacy = config.css?.devSourcemap
        if (legacy === undefined || !config.css) return
        delete config.css.devSourcemap
        const dev = config.dev ??= {}
        const previous = dev.sourcemap
        dev.sourcemap = typeof previous === 'boolean'
          ? { js: previous, css: previous }
          : { ...previous, css: previous?.css ?? legacy }
      },
    }],
  },
 runtimeConfig:{themeManager:{mode:'test'}},
})
