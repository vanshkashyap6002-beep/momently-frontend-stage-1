const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const read = p => require('node:fs').readFileSync(p,'utf8');
const origin = 'https://www.chermo.in';
function setup(path, choice='granted', referrer='') {
  const listeners={}, scripts=[], window={addEventListener:(k,v)=>listeners[k]=v};
  const location = new URL(origin+path);
  const state={choice};
  vm.runInNewContext(read('web/js/meta-pixel.js'),{
    window,location,URL,document:{referrer,createElement:()=>({}),head:{appendChild:s=>scripts.push(s)}},
    localStorage:{getItem:()=>state.choice}
  });
  return {window, scripts, state, listeners};
}
test('Meta never initializes without explicit opt-in or on private/injected URL',()=>{
  for(const [path,choice,ref] of [
    ['/templates/the-locker','denied',''], ['/templates/the-locker',null,''],
    ['/edit?id=secret','granted',''], ['/m/secret/token','granted',''],
    ['/studio?id=secret','granted',''], ['/templates/the-locker?email=private','granted',''],
    ['/templates/the-locker#private','granted',''], ['/templates/the-locker','granted',origin+'/edit?id=secret'],
    ['/templates/the-locker?utm_campaign=someone-private','granted',''],
    ['/contact','granted',''], ['/memory-studio/','granted','']
  ]) {
    const {window,scripts}=setup(path,choice,ref);
    assert.equal(window.fbq,undefined,path);assert.equal(scripts.length,0,path);
  }
});
test('consented public template sends only allowlisted events, no duplicate and no events after withdrawal',()=>{
  const {window,scripts,state,listeners}=setup('/templates/the-locker?utm_source=facebook&utm_medium=paid_social&utm_campaign=qa_locker');
  assert.equal(scripts.length,1);assert.equal(scripts[0].src,'https://connect.facebook.net/en_US/fbevents.js');
  window.chermoMeta.publicView();window.chermoMeta.publicView();window.chermoMeta.demoStarted();
  const queue=()=>Array.from(window.fbq.queue,a=>Array.from(a));
  assert.deepEqual(queue().filter(a=>a[0]==='track'),[['track','PageView'],['track','ViewContent']]);
  assert.deepEqual(queue()[0],['set','autoConfig',false,'1199886115756176']);
  state.choice='denied';listeners.storage();window.chermoMeta.publicView();window.chermoMeta.demoStarted();
  assert.deepEqual(queue().at(-1),['consent','revoke']);
});
test('actual sample event is allowed only on public demo and fires once',()=>{
  const {window}=setup('/studio?template=the-locker','granted',origin+'/templates/the-locker');
  window.chermoMeta.publicView();window.chermoMeta.demoStarted();window.chermoMeta.demoStarted();
  assert.deepEqual(Array.from(window.fbq.queue,a=>Array.from(a)).filter(a=>a[0].startsWith('track')),[['trackCustom','DemoStarted']]);
});
test('Meta is independent of GA4 consent and only a real demo event triggers loading',()=>{
  const scripts=[];
  const ctx = {window:{},location:{hostname:'www.chermo.in',pathname:'/studio'},localStorage:{getItem:k=>k==='chermo-meta-measurement-v1'?'granted':'denied'},document:{createElement:()=>({}),head:{appendChild:s=>scripts.push(s)}}};
  vm.runInNewContext(read('gift-funnel.mjs').replaceAll('export ',''),ctx);
  ctx.trackGift('gift_editor');ctx.trackGift('begin_checkout');ctx.trackGift('purchase');assert.equal(scripts.length,0);
  ctx.trackGift('gift_demo');ctx.trackGift('gift_demo');assert.equal(scripts.length,1);
  assert.equal(scripts[0].src,'/js/meta-pixel.js');
});
test('GA4 traffic labels carry fixed campaign class, never UTM values or URL data',()=>{
  for(const [query,expected] of [['?utm_source=facebook&utm_medium=paid_social&utm_campaign=qa_locker','qa_meta'],['?utm_source=instagram&utm_medium=paid_social&utm_campaign=private','meta_paid'],['?utm_source=instagram&utm_medium=organic_social','meta_organic'],['?utm_source=creator&utm_medium=referral','creator']]){
    const store={},handlers={},window={CHERMO_GA4_MEASUREMENT_ID:'G-TEST123'};
    vm.runInNewContext(read('web/js/analytics.js'),{window,URL,URLSearchParams,location:new URL(origin+'/templates/the-locker'+query),
      localStorage:{getItem:()=>null,setItem(){}},sessionStorage:{getItem:k=>store[k],setItem:(k,v)=>store[k]=v},
      document:{title:'Locker',referrer:'',head:{appendChild(){}},body:{appendChild(){}},addEventListener(){},createElement:()=>({setAttribute(){},addEventListener:(k,f)=>handlers[k]=f})}});
    handlers.click({target:{closest:q=>q==='[data-choice]'?{dataset:{choice:'granted'}}:null}});
    const view=window.dataLayer.find(x=>x[0]==='event'&&x[1]==='page_view')[2];
    assert.equal(view.entry_channel,expected);assert.equal(view.page_location,origin+'/templates/the-locker');
    assert.doesNotMatch(JSON.stringify(view),/private|utm_/);
  }
});
