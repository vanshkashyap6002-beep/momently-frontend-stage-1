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
  const query={select(){return this},eq(k,v){assert.equal(order[k],v);return this},maybeSingle(){return {data:order}}}
  const orders=cloudOrders({from:()=>query},null,true,true)
  const path=giftPath(order,true)
  assert.match(path,/^\/m\/a-gift\/[0-9a-f]{32}$/)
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
})
