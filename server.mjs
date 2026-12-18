// Local preview only. Production runs through server/server.js.
import http from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {mkdirSync,readFileSync} from 'node:fs'
import {hosting} from './server/v2/hosting.mjs'
import {gatewayConfig} from './server/v2/orders.mjs'
import {config,connect} from './server/v2/supabase.mjs'
import {createLocker} from './server/v2/runtime.mjs'

const gateway=gatewayConfig(process.env)
const {real,id}=gateway
const location=hosting(process.env)
const {port,origin}=location
const cfg=config(process.env)
const cloud=cfg?await connect(cfg):null
const catalogue=JSON.parse(readFileSync('catalogue.json','utf8')).map(t=>({...t,previewImageUrl:t.localImage||'',theme:t.occasion,
 previewSeed:t.slug==='the-locker'?origin+'/studio':t.previewSeed}))
mkdirSync('.local',{recursive:true})
const db=new DatabaseSync(process.env.V2_EPHEMERAL==='1'?':memory:':'.local/'+(cfg?'supabase-'+cfg.ref:'local')+(id?'-razor':'-demo')+'.sqlite')
db.exec('CREATE TABLE IF NOT EXISTS gifts (token TEXT PRIMARY KEY, slug TEXT UNIQUE, body TEXT, amount INTEGER, gateway TEXT, published INTEGER DEFAULT 0, created INTEGER)')
const {handle}=await createLocker({cloud,db,env:process.env,location,gateway,catalogue})
http.createServer(handle).listen(port,'127.0.0.1',()=>console.log('CHERMO V2 '+origin,cloud?'Private Supabase':'Local storage',real?'Razorpay LIVE':id?'Razorpay test':'Simulated payment'))
