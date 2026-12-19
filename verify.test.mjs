import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {readFileSync} from 'node:fs'
test('isolated V2 checkout, privacy and original Locker',async t=>{
  const base='http://localhost:3196'
  const child=spawn(process.execPath,['server.mjs'],{env:{V2_PORT:'3196',V2_EPHEMERAL:'1'},stdio:['ignore','pipe','inherit']})
  t.after(()=>child.kill())
  await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Server stopped')})])
  const get=path=>fetch(base+path)
  let cookie=''
  const post=(path,data)=>fetch(base+'/api/'+path,{method:'POST',headers:{Cookie:cookie,Origin:base,'Content-Type':'application/json'},body:JSON.stringify(data)})
  const page=await (await get('/')).text()
  assert.ok(page.includes('/my-gifts')&&page.includes('featured-templates-grid'))
  assert.match(await (await get('/templates')).text(),/the-locker/)
  assert.match(await (await get('/memory-studio/')).text(),/Free Polaroid Maker/)
  assert.equal((await get('/templates/the-locker')).url,base+'/studio')
  assert.equal(await (await get('/css/homepage.css')).text(),readFileSync('web/css/homepage.css','utf8'))
  assert.equal((await get('/.local/local-demo.sqlite')).status,404)
  assert.equal((await get('/api/quote').then(r=>r.json())).payable,14310)
  assert.equal((await get('/api/quote?code=BAD').then(r=>r.json())).code,'AUTO10')
  const q=await get('/api/quote?code=CHERMO20').then(r=>r.json())
  assert.equal(q.payable,12720)
  const gift={name:'Vansh',message:'</script><xss>',closing:'Have a lovely birthday',date:'2002-12-25',cake:'chocolate',
    photos:['data:image/webp;base64,'+readFileSync('server/v2/public/print-1.webp').toString('base64')],captions:['A good day'],music:null}
  const login=async(email,path='signup')=>{
    const res=await post(path,{email,password:'temporary-test-password'})
    assert.equal(res.status,200)
    cookie=res.headers.get('set-cookie').split(';')[0]
  }
  const readDraft=id=>fetch(base+'/api/draft?id='+id,{headers:{Cookie:cookie}})
  assert.equal((await post('save',{})).status,401)
  await login('buyer@example.test')
  const patch={...gift,name:'',samples:false,musicName:'',slug:'birthday-test'}
  const draft=await post('save',{patch}).then(r=>r.json())
  assert.ok(draft.id)
  const {id}=draft
  const order={id,rev:2,code:q.code,amount:q.payable}
  assert.equal((await post('save',{id,rev:1,patch:{name:'Vansh'}})).status,200)
  assert.equal((await post('save',{id,rev:1,patch:{name:'stale'}})).status,409)
  await post('auth/logout',{})
  assert.equal((await readDraft(id)).status,401)
  await login('other@example.test')
  assert.equal((await readDraft(id)).status,404)
  assert.equal((await post('save',{id,rev:2,patch:{name:'Other'}})).status,404)
  assert.equal((await post('order',order)).status,404)
  await login('buyer@example.test','login')
  assert.equal((await readDraft(id).then(r=>r.json())).gift.name,'Vansh')
  assert.equal((await post('order',{...order,amount:1})).status,409)
  assert.equal((await post('order',{...order,rev:1})).status,409)
  assert.equal((await post('order',order)).status,200)
  const duplicate=await post('save',{patch:{...patch,name:'Copy'}}).then(r=>r.json())
  assert.equal((await post('order',{...order,...duplicate})).status,409)
  assert.equal((await post('finish',{id})).status,400)
  assert.equal((await get('/m/birthday-test')).status,404)
  assert.equal((await post('status',{id}).then(r=>r.json())).amount,12720)
  assert.equal((await post('save',{id,rev:2,patch:{name:'Later'}})).status,200)
  for(let i=0;i<2;i++)assert.equal((await post('finish',{id,simulate:true}).then(r=>r.json())).link,'/m/birthday-test')
  assert.equal((await post('status',{id}).then(r=>r.json())).link,'/m/birthday-test')
  const html=await get('/m/birthday-test').then(r=>r.text())
  assert.ok(html.includes('Vansh')&&html.includes('2512')&&html.includes('id="keypanel"')&&html.includes('id="cake"')&&!html.includes('<xss>'))
  assert.ok(!html.includes('Happy Birthday, Later'))
  assert.equal((await post('order',{id,rev:3,update:true})).status,200)
  assert.ok((await get('/m/birthday-test').then(r=>r.text())).includes('"recipientName":"Later"'))
  for(let n=0;n<3;n++)assert.equal((await post('order',order)).status,200)
  assert.equal((await post('order',order)).status,429)
  assert.equal((await post('status',{id})).status,200)
  for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(m[1])
  await login('editions@example.test')
  const {templates}=await import('./server/v2/gift.mjs')
  for(const template of Object.keys(templates).filter(s=>s!=='the-locker')){
    if(template==='winter-album')await login('albums@example.test')
    const {id,rev}=await post('save',{patch:{...patch,...(template==='the-unfolding'?{photos:[],captions:[]}:{}),name:'Fixture',slug:template,template}}).then(r=>r.json())
    assert.ok(id,template)
    assert.equal((await post('save',{id,rev,patch:{template:'the-locker'}})).status,409)
    const quote=await fetch(base+'/api/quote?id='+id,{headers:{Cookie:cookie}}).then(r=>r.json())
    assert.equal((await post('order',{id,rev,amount:quote.payable})).status,200)
    const {link}=await post('finish',{id,simulate:true}).then(r=>r.json())
    assert.equal(link,'/m/'+template)
    assert.match(await get(link).then(r=>r.text()),/Fixture/)
  }
})
