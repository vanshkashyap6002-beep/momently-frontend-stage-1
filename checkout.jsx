import {templates,templateFor} from './server/v2/gift.mjs'
import {trackGift,trackPurchase} from './gift-funnel.mjs'
import React,{useEffect,useState} from 'react'

export async function request(path,data){
  const delays=path==='auth/me'&&!data?[1000,2500,5000]:[]
  // One deadline across retries. Never replay writes or payment requests.
  const signal=data?null:AbortSignal.timeout(45000)
  const options=data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{signal}
  for(const delay of [...delays,0]){
    const res=await fetch('/api/v2/'+path,options).catch(()=>null)
    if(signal?.aborted)throw Error('CHERMO is taking longer than usual. Please try again.')
    if(delay&&(!res||[502,503,504].includes(res.status))){
      await new Promise(resolve=>setTimeout(resolve,delay))
      continue
    }
    const result=res&&await res.json().catch(()=>null)
    if(!result)throw Error('We couldn’t reach CHERMO. Please try again in a moment.')
    if(!res.ok)throw Error(result.error||'Please retry.')
    return result
  }
}
async function pay(order){
  if(!order.key)return {simulate:true}
  if(!window.Razorpay)await new Promise((resolve,reject)=>{
    const js=document.createElement('script')
    js.src='https://checkout.razorpay.com/v1/checkout.js'
    js.onload=resolve
    js.onerror=()=>{js.remove();reject(Error('Could not load Razorpay. Retry checkout.'))}
    document.head.append(js)
  })
  return new Promise((resolve,reject)=>{
    const checkout=new window.Razorpay({key:order.key,order_id:order.orderId,amount:order.amount,currency:'INR',name:'CHERMO V2',
      handler:resolve,modal:{ondismiss:()=>reject(Error('Payment cancelled. Resume this checkout to continue.'))}})
    checkout.open()
  })
}
const money=p=>'₹'+(p/100).toFixed(2)
function DiscountTotal({original,payable}){
  const [amount,setAmount]=useState(payable)
  useEffect(()=>{
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
    const start=performance.now()
    let frame
    function tick(now){
      const remaining=Math.max(0,1-(now-start)/360)
      setAmount(Math.round(payable+(original-payable)*remaining**3))
      if(remaining)frame=requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick)
    return ()=>cancelAnimationFrame(frame)
  },[original,payable])
  return <strong className="row">Total <span aria-hidden="true">{money(amount)}</span><span className="exactPrice">{money(payable)}</span></strong>
}
export default function Checkout({draft,back,done}){
  const {id,rev,order}=draft
  const [q,setQ]=useState(null),[input,setInput]=useState(''),[applied,setApplied]=useState('')
  const [locked,setLocked]=useState(!!order),[checking,setChecking]=useState(!!order&&!order.live)
  const [busy,setBusy]=useState(false),[error,setError]=useState('')
  const local=location.hostname==='localhost'
  const free=q?.free||order?.amount===0
  const real=!!(q?.real||order?.real)
  async function update(value){
    setBusy(true);setError('')
    try{
      const quote=value&&q?.postQuote?{...await request('quote',{id,code:value}),postQuote:true}:await request('quote?'+new URLSearchParams({id,code:value}))
      setQ(quote)
      setApplied(quote.message?'':value)
      setInput(value)
    }catch{setError('Cannot load pricing. Retry the offer.')}
    finally{setBusy(false)}
  }
  useEffect(()=>{
    if(!order){
      trackGift('begin_checkout')
      update('')
    }
  },[])
  async function submit(){
    if(!free&&real&&!checking&&!order?.live&&!window.confirm('Pay '+money(order?.amount??q?.payable)+' with real money? '+(local?'This gift link works only on this computer.':'Anyone with your link can open this gift.')))return
    setBusy(true);setError('')
    try{
      const checkout=await request(checking?'status':'order',{id,rev,amount:q?.payable,code:applied,update:!!order?.live,confirmLive:real})
      if(checkout.link){
        if(order && !q?.trial)trackPurchase(id,order.amount,real,order.live,checkout.link)
        return done(checkout.link)
      }
      if(real&&checkout.amount!==(order?.amount??q?.payable))throw Error('Price changed. Reopen My Gifts to check the locked amount.')
      setLocked(true)
      if(checking){setChecking(false);return}
      const receipt=await pay(checkout)
      setChecking(true)
      const result=await request('finish',{id,...receipt})
      if(!q?.trial)trackPurchase(id,checkout.amount,real,order?.live,result.link)
      done(result.link)
    }catch(err){setError(err.message)}
    finally{setBusy(false)}
  }
  if(q?.trialBlocked)return <div className="checkout">
    <h2>Private test unavailable</h2>
    <p role="alert">The ₹1 window ended or this isn’t the selected Locker draft. No order was placed.</p>
    <a href="/my-gifts">Return to My Gifts</a>
  </div>
  return <div className="checkout">
    <h2>{order?.live?'Update this link':checking?'Check payment status':free?'Publish for free':'Pay & Publish'}</h2>
    <p>{order?.live?'Your existing link will show this version. No new payment.':locked?'Your price, link and approved version are locked. Check for an existing payment before resuming.':free?'Your private code covers the full price. No payment required.':'Your gift stays private until payment is verified.'}</p>
    {!locked&&q&&(!real||q.coupons)&&<fieldset disabled={busy}>
      <label>Coupon code<input value={input} placeholder={real?'Enter a coupon':'Try CHERMO20'} onChange={e=>setInput(e.target.value.trim().toUpperCase())}/></label>
      <div className="row"><button type="button" onClick={()=>update(input)}>Apply code</button>
      {(applied||input)&&<button type="button" onClick={()=>update('')}>Remove</button>}</div>
      {q&&<div className="summary"><div className="row">{templates[templateFor(draft.gift)]?.name||draft.gift.name} <span>{money(q.original)}</span></div>
        {q.code&&<div className="row">{q.code} {q.automatic?'· automatic':''}<span>−{money(q.original-q.payable)}</span></div>}
        {q.code&&<DiscountTotal key={q.code} original={q.original} payable={q.payable}/>}
        <small role="status">{q.message}</small></div>}
    </fieldset>}
    {!free&&!order?.live&&real&&<p role="alert"><strong>Live Razorpay · {money(order?.amount??q?.payable)}</strong><br/>{q?.trial&&'Private Locker test. '}Real payment. {local?'This link only works on this computer.':'After payment, anyone with the link can open your gift.'}</p>}
    {!free&&!order?.live&&!real&&(order||q)&&<p>{(q?.razor||order?.razor)?'Razorpay test mode':'Simulated checkout'} · No real charge.</p>}
    {error&&<p role="alert">{error}</p>}
    {!locked&&!busy&&error&&<button type="button" className="outline" onClick={()=>update(input)}>Refresh offers</button>}
    <button className="primary" disabled={busy||(!locked&&(!q||input!==applied))} onClick={submit}>
      {busy?'Please wait…':order?.live?'Publish changes':checking?'Check status & finish publishing':free?'Publish for free · ₹0':(locked?'Resume checkout':'Pay & Publish')+' · '+money(order?.amount??q?.payable??0)}
    </button>
    <button className="back" disabled={busy} onClick={back}>{locked&&!order?.live?'My Gifts':'Back to editing'}</button>
  </div>
}
