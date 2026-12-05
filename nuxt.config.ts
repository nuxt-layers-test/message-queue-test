import ts from 'typescript'

// Independent local-only acceptance host; no public deployment.
export default defineNuxtConfig({
 compatibilityDate:'2025-07-15',
 extends:['@nuxt-layers/theme-manager','@nuxt-layers/ui','@nuxt-layers/message-queue'],
 css:['~/assets/css/capabilities.css'],
 // Clock is consumed headlessly. Nitro must compile its source exports even
 // when pnpm resolves them inside node_modules rather than a Nuxt layer.
 nitro:{
  externals:{inline:['@nuxt-layers/clock']},
  rollupConfig:{
   plugins:[{
    name:'mq-clock-source-typescript',
    transform:{
     order:'pre',
     handler(code:string,id:string){
      const file=id.replaceAll('\\','/')
      if(!file.includes('/node_modules/@nuxt-layers/clock/')||!file.endsWith('.ts')||file.endsWith('.d.ts'))return null
      const result=ts.transpileModule(code,{
       fileName:file,
       compilerOptions:{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext,sourceMap:true,inlineSources:true},
      })
      return {code:result.outputText,map:result.sourceMapText?JSON.parse(result.sourceMapText):null}
     },
    },
   }],
  },
 },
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
