import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {accounts} from './server/v2/accounts.mjs'
import {config,connect,cloudSessions,mediaStore} from './server/v2/supabase.mjs'
import {draftStore,sampleFiles} from './server/v2/drafts.mjs'
import {cloudOrders,captured,verifyReceipt,gatewayConfig} from './server/v2/orders.mjs'
test('live requires explicit opt-in, dedicated keys and cloud mode',()=>{
  const env={CHERMO_V2_MODE:'supabase',V2_RAZORPAY_LIVE_ID:'rzp_live_example',V2_RAZORPAY_LIVE_SECRET:'fixture'}
  assert.equal(gatewayConfig(env).id,undefined)
  assert.throws(()=>gatewayConfig({RAZORPAY_TEST_ID:env.V2_RAZORPAY_LIVE_ID,RAZORPAY_TEST_SECRET:'fixture'}))
  env.CHERMO_V2_LIVE='enabled'
  assert.ok(gatewayConfig(env).real)
  assert.throws(()=>gatewayConfig({...env,CHERMO_V2_MODE:'local'}))
  assert.throws(()=>gatewayConfig({...env,V2_RAZORPAY_LIVE_ID:'rzp_test_example'}))
})
import {createHmac} from 'node:crypto'

test('Razorpay binds signature, payment, amount, currency and capture to the stored order',()=>{
  const order={gateway:'order_abc',amount:12720}
  const p={id:'pay_123',order_id:order.gateway,amount:12720,currency:'INR',status:'captured',captured:true}
  const receipt={razorpay_order_id:p.order_id,razorpay_payment_id:p.id,
    razorpay_signature:createHmac('sha256','test').update('order_abc|pay_123').digest('hex')}
  assert.equal(verifyReceipt(order,receipt,'test'),p.id)
  for(const changes of [{razorpay_order_id:'order_other'},{razorpay_signature:'0'.repeat(64)},{razorpay_payment_id:'pay_456'}]){
    assert.throws(()=>verifyReceipt(order,{...receipt,...changes},'test'))
  }
  assert.throws(()=>verifyReceipt(order,{simulate:true},'test'))
  assert.ok(captured(order,p))
  for(const changes of [{amount:1},{order_id:'order_other'},{currency:'USD'},{status:'authorized'},{captured:false}]){
    assert.equal(captured(order,{...p,...changes}),false)
  }
})

test('Private checkout stays locked until verified and resumes after duplicate receipt',async()=>{
  const rows=[],payments=[],files=new Map()
  const client={from(table){
    const data=table==='chermo_v2_orders'?rows:payments
    const filters=[]
    let change
    const execute=()=>{
      const found=data.find(r=>filters.every(f=>f(r)))
      if(!found)return {data:null}
      if(change)Object.assign(found,change)
      return {data:{...found,chermo_v2_payments:payments.filter(p=>p.token===found.token)}}
    }
    return {
      insert(row){if(data.some(r=>r.token===row.token))return {error:{code:'23505'}}
        data.push({...row,live:false});return {}},
      update(v){change=v;return this},select(){return this},
      eq(k,v){filters.push(r=>r[k]===v);return this},is(k,v){return this.eq(k,v)},
      lte(k,v){filters.push(r=>r[k]<=v);return this},maybeSingle:execute,then(resolve){resolve(execute())}
    }
  }}
  const bucket={upload:async(k,v)=>{files.set(k,v);return {}}}
  const api=cloudOrders(client,bucket,true)
  const reserved=await api.reserve({draft:'a',token:'b',slug:'gift',snapshot:'{}',amount:12720,rev:3})
  const order=await api.attach(reserved,'order_abc')
  assert.equal(order.gateway,'order_abc')
  assert.equal(await api.recipient('gift'),null)
  await assert.rejects(api.publish(order),/pending/)
  await api.record(order,'pay_123')
  await api.record(order,'pay_123')
  await assert.rejects(api.record(order,'pay_other'),/review/)
  assert.equal(payments.length,1)
  assert.equal(await api.recipient('gift'),null)
  await api.publish(await api.purchase('a'))
  assert.ok(files.has((await api.recipient('gift')).object))
  assert.equal(await cloudOrders(client,bucket,false).recipient('gift'),null)
  assert.equal(await cloudOrders(client,bucket,true,true).recipient('gift'),null)
})

test('V2 reuses samples and protects shared photos, other accounts and recovery files',async()=>{
  const samples=sampleFiles('server/v2/public')
  const [sample,bytes]=samples.entries().next().value
  const used='a'.repeat(64),extra='b'.repeat(64)
  const moved=[],removed=[]
  const bucket={
    list:async(dir,{offset})=>{
      assert.equal(dir,'drafts/buyer')
      return {data:offset?[]:[sample,used,extra,'unknown'].map(name=>({name}))}
    },
    download:async()=>({data:new Blob([bytes])}),
    remove:async paths=>{removed.push(...paths);return {}},
    move:async(from,to)=>{moved.push(from);assert.ok(to.startsWith('recovery/buyer/'));return {}}
  }
  const media=mediaStore(bucket,samples)
  const gift={photos:['data:image/webp;base64,'+bytes.toString('base64')],music:null}
  const stored=await media.store('buyer',gift)
  assert.equal(stored.photos[0].sample,sample)
  assert.deepEqual(await media.load('buyer',stored),gift)
  const query={
    select(){return this},order(){return this},
    eq(k,v){assert.equal(k,'owner');assert.equal(v,'buyer');return this},
    range(offset){return {data:offset?[]:[{body:stored},{body:{photos:[{path:'drafts/buyer/'+used}]}}]}}
  }
  const store=draftStore({from:()=>query},bucket,()=>null,samples)
  await store.serialize('buyer',async()=>{},true)
  assert.deepEqual(removed,['drafts/buyer/'+sample])
  assert.deepEqual(moved,['drafts/buyer/'+extra])
})

test('Cloud updates check both owner and revision, reject stale edits and serialize writes',async()=>{
  const filters=[],order=[]
  const query={update(){return this},eq(k,v){filters.push([k,v]);return this},
    select(){return this},maybeSingle(){return {data:null}}}
  const store=draftStore({from:()=>query})
  await assert.rejects(store.commit('owner',{id:'one',rev:4},{}),e=>e.status===409)
  assert.deepEqual(filters,[['owner','owner'],['id','one'],['rev',4]])
  await Promise.all([store.serialize('owner',async()=>{await new Promise(r=>setImmediate(r));order.push(1)}),
    store.serialize('owner',async()=>order.push(2))])
  assert.deepEqual(order,[1,2])
})

test('production env never activates V2, partial cloud config fails closed',()=>{
  assert.equal(config({SUPABASE_URL:'unrelated',SUPABASE_SERVICE_ROLE_KEY:'unused'}),null)
  assert.throws(()=>config({CHERMO_V2_MODE:'supabase'}))
  assert.throws(()=>config({CHERMO_V2_MODE:'supabase',V2_SUPABASE_URL:'https://example.org'}))
})
test('SDK uses distinct keys for auth and storage, creates only a missing private bucket',async t=>{
  const cfg={url:'https://aaaaaaaaaaaaaaaaaaaa.supabase.co',publishable:'sb_publishable_test',secret:'sb_secret_test'}
  let bucket=null,writes=0
  t.mock.method(globalThis,'fetch',async (url,opt)=>{
    const path=new URL(url).pathname
    const apiKey=new Headers(opt.headers).get('apikey')
    if(path==='/auth/v1/settings'){
      assert.equal(apiKey,cfg.publishable)
      return Response.json({external:{email:true}})
    }
    assert.equal(apiKey,cfg.secret)
    if(path==='/storage/v1/bucket'&&opt.method==='POST'){
      const body=JSON.parse(opt.body)
      assert.equal(body.id,'chermo-v2')
      assert.equal(body.public,false)
      bucket=body
      writes++
      return Response.json(body)
    }
    assert.equal(path,'/storage/v1/bucket/chermo-v2')
    return bucket?Response.json(bucket):Response.json({message:'Bucket not found',statusCode:'404',error:'Not Found'},{status:400})
  })
  await assert.rejects(connect(cfg),/unavailable/)
  await connect(cfg,{setup:true})
  await connect(cfg,{setup:true})
  assert.equal(writes,1)
  bucket.public=true
  await assert.rejects(connect(cfg,{setup:true}),/unavailable/)
  assert.equal(writes,1)
})
test('Google PKCE challenge matches the verifier sent by the installed Supabase SDK',async t=>{
  const cfg={url:'https://aaaaaaaaaaaaaaaaaaaa.supabase.co',publishable:'sb_publishable_test',secret:'sb_secret_test'}
  const user={id:'buyer',email:'buyer@example.test',email_confirmed_at:'2026-01-01'}
  let verifier
  t.mock.method(globalThis,'fetch',async(url,opt)=>{
    const path=new URL(url).pathname
    if(path==='/auth/v1/settings')return Response.json({external:{google:true}})
    if(path==='/storage/v1/bucket/chermo-v2')return Response.json({public:false})
    assert.equal(path,'/auth/v1/token')
    verifier=JSON.parse(opt.body).code_verifier
    return Response.json({access_token:'fixture',refresh_token:'refresh',expires_in:3600,token_type:'bearer',user})
  })
  const cloud=await connect(cfg)
  const sessions=cloudSessions(cloud.authClient,443,true)
  let cookie
  const res={setHeader:(_,value)=>{cookie=value}}
  const {url}=await sessions.beginGoogle(res,'https://www.chermo.in','/edit')
  const params=new URL(url).searchParams
  assert.equal(params.get('provider'),'google')
  assert.equal(params.get('code_challenge_method').toLowerCase(),'s256')
  assert.equal(await sessions.finishGoogle({headers:{cookie}},res,'fake-code'),'/edit')
  const {createHash}=await import('node:crypto')
  assert.equal(createHash('sha256').update(verifier).digest('base64url'),params.get('code_challenge'))
})
test('verification, per-user session renewal, identity and logout',async()=>{
  let cookie='',renewals=0
  const res={setHeader:(_,value)=>{cookie=value}}
  const session={access_token:'test-access',refresh_token:'test-refresh',expires_at:0}
  const user={id:'buyer-uid',email:'buyer@example.test'}
  const client={
    signUp:async()=>({data:{session:null}}),
    signInWithPassword:async()=>({data:{session,user}}),
    refreshSession:async()=>{renewals++;return {data:{session:{...session,expires_at:Date.now()/1000+3600}}}},
    getUser:async()=>({data:{user}}),signOut:async()=>({})
  }
  const s=cloudSessions(()=>client,3013),req={headers:{}},data={email:user.email,password:'local-test-only'}
  assert.deepEqual(await s.auth(req,res,'signup',data),{confirm:true})
  assert.equal(cookie,'')
  await s.auth(req,res,'login',data)
  assert.match(cookie,/HttpOnly; SameSite=Strict/)
  assert.ok(!cookie.includes('test-access'))
  req.headers.cookie=cookie.split(';')[0]
  const [buyer]=await Promise.all([s.identity(req),s.identity(req)])
  assert.equal(renewals,1)
  assert.equal(buyer.owner,user.id)
  await s.auth(req,res,'logout',{})
  assert.equal(await s.identity(req),null)
})
test('private storage preserves assets, isolates owners and avoids uploads on text edits',async()=>{
  const files=new Map()
  let downloads=0
  const storage=mediaStore({
    async upload(path,bytes,opts){
      assert.ok(path.startsWith('drafts/buyer-uid/'))
      assert.equal(opts.upsert,false)
      files.set(path,bytes)
      return {error:null}
    },
    async download(path){downloads++;return {data:new Blob([files.get(path)])}}
  })
  const db=new DatabaseSync(':memory:')
  const a=accounts(db,3013,storage),owner='buyer-uid'
  const patch={name:'Mira',message:'Letter',closing:'Wish',date:'2001-12-25',cake:'chocolate',slug:'mira',samples:false,
    photos:['data:image/webp;base64,QUJD'],captions:['Snow'],music:'data:audio/mpeg;base64,QUJD',musicName:'snow.mp3'}
  const first=await a.save(owner,{patch})
  assert.equal(files.size,2)
  assert.ok(!a.mine(owner,first.id).body.includes('base64'))
  await a.save(owner,{...first,patch:{name:'Aditi'}})
  assert.equal(downloads,0)
  await assert.rejects(a.open('other',first.id),/not found/)
  assert.equal(downloads,0)
  const loaded=await a.open(owner,first.id)
  assert.deepEqual(JSON.parse(loaded.body),{...patch,name:'Aditi'})
  db.close()
})
