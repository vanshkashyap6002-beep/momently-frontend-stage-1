process.env.NODE_ENV='production'
import {build} from 'vite'
import {readFileSync as read,writeFileSync as write,readdirSync} from 'node:fs'
import {resolve} from 'node:path'
const r='server/v2/originals/winter-source/'
const code=path=>read(r+path,'utf8')
const res=await build({configFile:false,define:{'process.env.NODE_ENV':'"production"'},build:{write:false,lib:{entry:resolve(r+'main.tsx'),name:'Winter',formats:['iife']},minify:true}})
const script=[res].flat()[0].output[0].code
const css=code('styles.css').replaceAll(/\.\.\/public\/fonts\/([\w.]+)/g,(_,file)=>'data:font/woff2;base64,'+read(r+'fonts/'+file).toString('base64'))
const licenses=readdirSync(r+'licenses').map(f=>code('licenses/'+f)).concat(['react','react-dom','scheduler'].map(p=>read('node_modules/'+p+'/LICENSE','utf8'))).join('\n')
const html=code('index.html').replace(/<link rel="icon"[^>]+>/,'').replace('<script type="module" src="/src/main.tsx"></script>','<!--CONTENT-->')
write('server/v2/originals/winter.bundle.mjs','// Generated from chermo winter-album 711fbec with React and Vite.\nexport const winter='+JSON.stringify({html,script,css,licenses}))


