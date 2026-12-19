import {test} from 'node:test'
import assert from 'node:assert/strict'
import {hosting,giftPath,recipientFor} from './server/v2/hosting.mjs'
import {cloudOrders,lockerTrial} from './server/v2/orders.mjs'
import {createHash} from 'node:crypto'

test('private Locker price requires the right owner, draft, local live mode and time',()=>{
  const key=createHash('sha256').update('owner:draft').digest('hex')
  const eligible=lockerTrial(key,false,true,0)
  assert.equal(eligible('owner','draft',3599999),true)
  assert.equal(eligible('owner','draft',3600000),false)
  assert.equal(eligible('other','draft',0),false)
  assert.equal(eligible('owner','other',0),false)
  assert.equal(eligible(null,'draft',0),false)
  assert.equal(lockerTrial(undefined,false,true)('owner','draft'),false)
  assert.throws(()=>lockerTrial(key,true,true))
  assert.throws(()=>lockerTrial(key,false,false))
})

test('standalone simulator cannot replace the shared Render server',()=>{
  assert.throws(()=>hosting({RENDER:'true'}))
  assert.throws(()=>hosting({V2_HOSTED:'1'}))
  assert.equal(hosting({V2_PORT:'3013'}).origin,'http://localhost:3013')
})

test('Hosted links need the exact path, a live order and a matched payment',async()=>{
  const order={token:'test-token',slug:'a-gift',live:false,mode:'razorpay_live',chermo_v2_payments:null}
  const query={select(){this.row=order;return this},eq(k,v){if(order[k]!==v)this.row=null;return this},maybeSingle(){return {data:this.row}}}
  const orders=cloudOrders({from:()=>query},null,true,true)
  const path=giftPath(order,true)
  assert.match(path,/^\/m\/a-gift\/[\w-]{22}$/)
  assert.equal(await recipientFor(path,orders,true),null)
  order.live=true
  assert.equal(await recipientFor(path,orders,true),null)
  order.chermo_v2_payments={token:order.token}
  order.live=false
  assert.equal(await recipientFor(path,orders,true),null)
  order.live=true
  assert.equal(await recipientFor('/m/a-gift',orders,true),null)
  assert.equal(await recipientFor(giftPath({...order,token:'another'},true),orders,true),null)
  assert.equal((await recipientFor(path,orders,true)).slug,'a-gift')
  assert.equal(giftPath({...order,rev:8},true),path)
  const legacy='/m/a-gift/'+Buffer.from(path.split('/').pop(),'base64url').toString('hex')
  assert.equal((await recipientFor(legacy,orders,true)).slug,'a-gift')
})

test('Aliases require a paid gift and editing them preserves legacy access',async()=>{
  const row={draft:'mine',mode:'simulation',token:'private',live:true,slug:'orig',share_alias:null}
  const other={...row,draft:'other',token:'other',slug:'taken'}
  const client={from(){
    let rows=[row,other],patch
    return {select(){return this},eq(k,v){rows=rows.filter(r=>r[k]===v);return this},
      update(value){patch=value;return this},maybeSingle(){
        if(patch&&rows.length)Object.assign(rows[0],patch)
        return {data:rows[0]||null}
      }}
  }}
  const orders=cloudOrders(client,null,false)
  assert.deepEqual(await orders.customLink('new',{alias:'draft',checkOnly:true},true),{available:true})
  assert.deepEqual(await orders.customLink('new',{alias:'taken',checkOnly:true},true),{available:false})
  const set=(alias,checkOnly=false)=>orders.customLink('mine',{alias,checkOnly},true)
  await assert.rejects(set('test'),/Publish/)
  row.chermo_v2_payments={token:row.token}
  await assert.rejects(set('../bad'),/lowercase/)
  assert.deepEqual(await set('taken',true),{available:false})
  await assert.rejects(set('taken'),/taken/)
  const original=giftPath(row,true)
  const {link}=await set('for-you')
  assert.equal((await recipientFor(link,orders,true)).token,row.token)
  await set('with-love')
  assert.equal(await recipientFor(link,orders,true),null)
  assert.equal((await recipientFor(original,orders,true)).token,row.token)
  assert.equal(await recipientFor(original.replace('orig','with-love'),orders,true),null)
})
