const test = require('node:test')
const assert = require('node:assert/strict')
const vm = require('node:vm')
const read = path => require('node:fs').readFileSync(path,'utf8')

test('gift measurement requires consent, rejects unrelated messages and excludes private fields',()=>{
  const origin='https://www.chermo.in', parent={}, listeners={}
  let choice='denied'
  const window={CHERMO_GA4_MEASUREMENT_ID:'G-EXAMPLE',addEventListener:(k,v)=>listeners[k]=v}
  const context={location:{origin},window,parent,document:{createElement:()=>({}),head:{appendChild(){}}},
    localStorage:{getItem:()=>choice},sessionStorage:{getItem:()=>'search'}}
  const start=()=>vm.runInNewContext(read('web/js/measure.js'),context)
  start()
  assert.equal(window.dataLayer,undefined)
  choice='granted'
  start()
  const send=(event,extra={},source=parent)=>listeners.message({source,origin,data:{event,...extra,name:'private-name'}})
  send('gift_demo',{},{});send('fake');send('purchase',{amount:0})
  for(const event of ['gift_demo','gift_editor','gift_review','begin_checkout'])send(event)
  send('purchase',{amount:15900,transaction:'a'.repeat(32)})
  choice='denied';send('gift_demo')
  const events=window.dataLayer.filter(a=>a[0]==='event')
  assert.deepEqual(Array.from(events,a=>a[1]),['gift_demo','gift_editor','gift_review','begin_checkout','purchase'])
  assert.equal(events[4][2].value,159)
  assert.equal(events[4][2].entry_channel,'search')
  assert.doesNotMatch(JSON.stringify(events),/private-name/)
})

test('purchase needs a successful live publication and a stable opaque reference', async()=>{
  const messages=[]
  const context={crypto,TextEncoder,location:{hostname:'www.chermo.in',origin:'https://www.chermo.in'},
    localStorage:{getItem:()=>'granted'},document:{createElement:()=>({}),body:{appendChild(el){
      el.contentWindow={postMessage:data=>messages.push(data)};el.onload()
    }}}}
  vm.runInNewContext(read('gift-funnel.mjs').replaceAll('export ',''),context)
  const send=(amount,real,live,link)=>context.trackPurchase('private-id',amount,real,live,link)
  await send(0,true,false,'/m/private');await send(100,false,false,'/m/private')
  await send(100,true,true,'/m/private');await send(100,true,false,null)
  assert.equal(messages.length,0)
  await send(100,true,false,'/m/private');await send(100,true,false,'/m/private')
  assert.equal(messages.length,2)
  assert.equal(messages[0].transaction,messages[1].transaction)
  assert.doesNotMatch(JSON.stringify(messages),/private/)
})
