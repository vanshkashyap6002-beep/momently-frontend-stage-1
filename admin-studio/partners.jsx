import React,{useState,useEffect} from 'react'
import {api} from './controls.jsx'
import './partners.css'

const money=n=>(n/100).toLocaleString('en-IN',{style:'currency',currency:'INR'})
const date=t=>new Date(t).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'})
const link=handle=>location.origin+'/?ref='+handle
export default function Partners({templates,coupons,passes=false}){
 const [data,set]=useState(null),[error,warn]=useState(''),[busy,wait]=useState(false),[open,toggle]=useState(false)
 async function send(body){
  if(busy)return
  wait(true);warn('')
  try{set(await api('partners',body?'POST':'GET',body));if(body)toggle(false)}
  catch(e){warn(e.message)}finally{wait(false)}
 }
 useEffect(()=>{send()},[])
 function submit(e){
  e.preventDefault()
  const f=new FormData(e.currentTarget),v=Object.fromEntries(f)
  send(passes?{...v,action:'pass',maximum:+v.maximum,per:+v.per,templates:f.getAll('design'),expires:v.expires?v.expires+'T23:59:59+05:30':null}
   :{...v,action:'partner',days:+v.days,rate:+v.rate})
 }
 function csv(){
  const rows=[['Partner','Date','Order','Status','Paid INR','Refund INR','Commission INR'],...data.entries.filter(e=>e.handle).map(e=>[e.handle,date(e.created),e.token,e.state,e.amount/100,e.refunded/100,e.commission/100])]
  const a=document.createElement('a');a.download='chermo-commissions.csv';a.href=URL.createObjectURL(new Blob([rows.map(r=>r.join(',')).join('\n')],{type:'text/csv'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
 const pause=p=><button disabled={busy} className="line" onClick={()=>send({action:'pause',handle:p.handle,code:p.code,paused:!p.paused})}>{p.paused?'Resume':'Pause'}</button>
 return <div className="partners">
 <div className="row heading">{passes?<h2>Private gift codes</h2>:<h1>Partners</h1>}
 <button className="primary" disabled={busy||!data} onClick={()=>toggle(!open)}>{open?'Close':passes?'New private code':'Add partner'}</button>
 <button className="line" disabled={busy} onClick={()=>send()}>Refresh</button>
 {!passes&&data&&<button className="line" onClick={csv}>Export CSV</button>}</div>
 <p>{passes?'100% off automated gifts. Only someone who enters the code can use it. Leave designs unchecked for all templates.':'The last eligible link gets credit unless a partner coupon is applied. The rate is locked at checkout. Payouts are manual.'}</p>
 {error&&<p role="alert">{error}</p>}
 {open&&<article><form onSubmit={submit}>
 {passes?<><label>Private code<input name="code" pattern="[a-zA-Z0-9][a-zA-Z0-9_\-]{2,31}" required/></label>
 <label>Maximum gifts<input type="number" name="maximum" defaultValue="5" min="1" required/></label>
 <label>Per account<input type="number" name="per" min="1" defaultValue="1" required/></label>
 <label>Only this email · optional<input type="email" name="email"/></label>
 <label>Last day · IST · optional<input type="date" name="expires"/></label>
 <fieldset><legend>Limit to selected designs</legend>{templates.filter(t=>t.isEnabled).map(t=><label key={t.slug}><input name="design" type="checkbox" value={t.slug}/>{t.name}</label>)}</fieldset></>:<>
 <label>Name<input name="name" required/></label><label>Partner’s sign-in email<input name="email" type="email" required/></label>
 <label>Link · ?ref=<input name="handle" placeholder="riya" required/></label>
 <label>Commission %<input name="rate" type="number" min="1" max="100" defaultValue="20" required/></label>
 <label>Tracking days<input name="days" type="number" min="1" max="90" defaultValue="30" required/></label>
 <label>Manual coupon<select name="code"><option value="">Link only</option>{coupons.filter(c=>!c.archived&&!c.auto_apply).map(c=><option key={c.code}>{c.code}</option>)}</select></label>
 </>}
 <button disabled={busy} className="primary">Save {passes?'private code':'partner'}</button></form></article>}
 {passes?data?.passes.map(p=>{
  const uses=data.entries.filter(e=>e.pass===p.code)
  return <article key={p.code}><div className="row"><h2>{p.code}</h2><span className="badge">{p.paused?'Paused':Date.parse(p.expires)<Date.now()?'Expired':uses.length>=p.maximum?'Limit reached':'Private'}</span>{pause(p)}</div>
  <p>{uses.length} / {p.maximum} claimed · {p.per_user} per account · {p.email||'Any signed-in buyer'} · {p.expires?date(p.expires):'No expiry'}</p>
  <small>{p.templates.join(', ')||'All automated templates'}</small>
  <details><summary>Redemption history</summary>{uses.map(e=><p key={e.token}>{date(e.created)} · {e.listing} · {e.token.slice(0,8)} · {e.state}</p>)}</details></article>
 }):data?.partners.map(p=>{
  const sales=data.entries.filter(e=>e.handle===p.handle),sum=fn=>money(sales.reduce((n,e)=>n+fn(e),0))
  return <article key={p.handle}><div className="row"><h2>{p.name}</h2><span className="badge">{p.paused?'Paused':'Active'} · {p.rate}%</span>{pause(p)}</div>
   <p>{p.email} · {p.days} days · {p.coupon||'Link only'}</p>
   <div className="row"><code>{link(p.handle)}</code><button className="line" onClick={async e=>{const btn=e.currentTarget;try{await navigator.clipboard.writeText(link(p.handle));btn.textContent='Copied'}catch{warn('Select and copy the link manually.')}}}>Copy link</button></div>
   <div className="metrics">{[['Clicks',p.clicks],['Visitors',p.visitors],['Orders',sales.length],['Link conversion',p.visitors?(p.converted*100/p.visitors).toFixed(1)+'%':'—'],['Net sales',sum(e=>e.amount-e.refunded)],['Commission',sum(e=>e.commission)]].map(([k,v])=><div key={k}><small>{k}</small><strong>{v}</strong></div>)}</div>
   {sales.map(e=><div key={e.token} className="row sale"><span>{date(e.created)} · {e.listing} · {e.token.slice(0,8)}</span><strong>{money(e.commission)} · {e.state}</strong>
   {!!e.refunded&&<small>Refund {money(e.refunded)}{e.state==='paid'?' · reconcile payout manually':''}</small>}
   {e.state!=='paid'&&e.commission>0&&<button className="line" disabled={busy} onClick={()=>{if(confirm(e.state==='pending'?'Approve this amount?':'Confirm you already paid this amount outside CHERMO.'))send({action:e.state==='pending'?'approved':'paid',token:e.token,net:e.amount-e.refunded})}}>{e.state==='pending'?'Approve':'Mark paid'}</button>}</div>)}
  </article>
 })}
 {passes&&<h2>Standard coupons</h2>}
 </div>
}
