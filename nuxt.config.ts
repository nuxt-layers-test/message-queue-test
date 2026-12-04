// Independent local-only acceptance host; no public deployment.
export default defineNuxtConfig({
 compatibilityDate:'2025-07-15',
 extends:['@nuxt-layers/theme-manager','@nuxt-layers/message-queue'],
 devtools:{enabled:false},
 devServer:{host:'127.0.0.1',port:3108},
 app:{head:{title:'Message Queue acceptance',htmlAttrs:{lang:'en-GB'}}},
 routeRules:{'/':{ssr:false}},
 runtimeConfig:{themeManager:{mode:'test'}},
})
