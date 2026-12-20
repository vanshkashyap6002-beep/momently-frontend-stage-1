import {shell} from './server/v2/shell.mjs'
import {templates} from './server/v2/gift.mjs'
import {build} from 'vite'
import {cpSync,readFileSync,writeFileSync,mkdtempSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const site=process.argv.includes('--site')
const output=site?'.local/studio-build':'dist'
await build({define:{__STUDIO_RELEASES__:JSON.stringify(process.env.CHERMO_STUDIO_ENABLED==='1')},configFile:false,resolve:{alias:{'./editions.mjs':fileURLToPath(new URL('./browser-editions.mjs',import.meta.url))}},envDir:false,publicDir:'server/v2/public',build:{outDir:output}})
cpSync(output+'/index.html',output+'/studio.html')
let target='public-dist'
if(site&&process.argv.includes('--fixture')){
  const {build:buildSite}=await import('./scripts/build-site.mjs')
  mkdirSync('.local',{recursive:true})
  target=mkdtempSync('.local/site-')+'/site'
  process.env.V2_ENABLED='1'
  const rows=JSON.parse(readFileSync('tests/fixtures/catalogue-2026-11-29.json','utf8'))
  buildSite(rows.map(row=>({...row,isEnabled:true})),target)
  console.log('Fixture site:',target)
}
if(!site&&!process.argv.includes('--standalone')){
// A one-way snapshot. The server only exposes dist.
for(const folder of ['assets','css','memory-studio','templates','blog','updates']){
  cpSync('web/'+folder,'dist/'+folder,{recursive:true})
}
cpSync('web/js','dist/js',{recursive:true,filter:p=>!/[\\/]admin/.test(p)})
for(const name of ['index','templates','about','contact','terms','privacy-policy','cookie-policy','refund-policy','anniversary-memory-page','birthday-memory-page','best-friend-memory-page','proposal-page']){
  cpSync('web/'+name+'.html','dist/'+name+'.html')
}
function edit(path,transform){
 const file='dist/'+path
 writeFileSync(file,transform(readFileSync(file,'utf8')))
}
edit('js/main.js',s=>s.replace('"https://momently-server0-1.onrender.com"','location.origin'))
for(const path of ['js/analytics.js','js/analytics-config.js'])writeFileSync('dist/'+path,'// Offline preview')
writeFileSync('dist/js/auth.js','// V2 has its own local accounts.')
for(const page of ['index.html','templates.html']){
  edit(page,s=>s.replace(/<script>\s*\/\/ Dynamic header visibility check[\s\S]*?<\/script>/,'')
    .replace(/href="\/login"([^>]*)>\s*Login/g,'href="/my-gifts"$1>My Gifts')
    .replace(/(<article[^>]*data-fallback-slug="the-locker"[\s\S]*?)Use Template/,'$1Try Demo'))
}
edit('js/templates.js',s=>s
  .replace("'Order this design'","'View details'")
  .replace('const lockerEnabled = false','const lockerEnabled = true')
  .replace('const studioSlugs = []','const studioSlugs = '+JSON.stringify(Object.keys(templates)))
  .replace(/async function handleUseTemplate\(slug\) \{[\s\S]*?\n  \}/,
  'function handleUseTemplate(slug) {\n    location.assign(demoUrl(slug)||"/templates/"+encodeURIComponent(slug));\n  }'))
}
// React previews and published pages use the very same original HTML.
writeFileSync(output+'/locker-shell.txt',shell)
if(site){
  // Keep the indexed homepage and the other template routes intact.
  for(const name of ['studio.html','assets','winter-samples','album-samples','locker-shell.txt','print-1.webp','print-3.webp','train-afternoon.webp','the-locker.webp']){
    cpSync(output+'/'+name,target+'/'+name,{recursive:true})
  }
}

if(process.env.CHERMO_STUDIO_ENABLED==='1'){
  const outDir=fileURLToPath(new URL('./'+(site?target:output)+'/admin/studio',import.meta.url))
  await build({root:'admin-studio',base:'/admin/studio/',configFile:false,envDir:false,
    resolve:{alias:{'./editions.mjs':fileURLToPath(new URL('./browser-editions.mjs',import.meta.url))}},build:{outDir,emptyOutDir:true}})
}
