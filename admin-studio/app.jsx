import Partners from './partners.jsx'
import Library from "./library.jsx"
import Controls,{api} from './controls.jsx'
import Studio from './studio.jsx'
import React,{useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {Flower2,LayoutGrid,Layers,ShoppingBag,Ticket,LogOut,RefreshCw,ArrowRight,LockKeyhole} from 'lucide-react'
import '@fontsource/dm-sans/latin-400.css'
import '@fontsource/dm-sans/latin-600.css'
import '@fontsource/playfair-display/latin-500.css'
import './style.css'
import './admin.css'
const local=location.hostname==='localhost'
const sections={Overview:LayoutGrid,Templates:Layers,Studio:LayoutGrid,Orders:ShoppingBag,Coupons:Ticket,Partners:Flower2}
const brand=<div className="brand"><Flower2/> CHERMO</div>
const date=x=>x?new Date(x).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'}):'—'
const money=x=>x==null?'—':Number(x).toLocaleString('en-IN',{style:'currency',currency:'INR'})
const feeds=['templates','orders','automated','coupons','summary']
async function read(feed,body){
 try{
  if(feed==='summary')return (await api('studio','POST',{management:true,action:'summary'})).rows
  const data=await api(feed,['login','logout'].includes(feed)?'POST':'GET',body)
  return data.admin||data[feed==='automated'?'orders':feed==='coupons'?'campaigns':feed]||data
 }catch(e){throw e.status}
}
function App(){
 useEffect(()=>{read('me').then(({fullName})=>setUser({fullName})).catch(()=>{})},[])
 const [user,setUser]=useState(null),[busy,wait]=useState(false),[error,warn]=useState('')
 async function signIn(e){
  e.preventDefault()
  const form=e.currentTarget
  wait(true);warn('')
  try{
   await read('login',Object.fromEntries(new FormData(form)))
   form.reset()
   const {fullName}=await read('me')
   setUser({fullName})
  }catch(code){warn(code===401?'Check your administrator email and password.':code===429?'Too many attempts. Wait before trying again.':'Could not verify your account. Check Render and retry.')}
  finally{wait(false)}
 }
 if(user)return <Panel user={user} close={reason=>{setUser(null);warn(reason)}}/>
 return <div className="login"><article>{brand}<h1>Admin Studio</h1><p>{local?'Isolated preview · Use the demo account only.':'Sign in with your existing CHERMO administrator account.'}</p>
 <form onSubmit={signIn}><label>Email<input type="email" name="email" autoComplete="username" required/></label><label>Password<input name="password" type="password" autoComplete="current-password" required/></label>
 {error&&<p role="alert">{error}</p>}<button className="primary" disabled={busy}>{busy?'Checking account…':'Sign in'}<ArrowRight/></button></form>
 <small><LockKeyhole/> Private drafts · Administrator access</small></article></div>
}
function Panel({user,close}){
 const [publishing,setPublishing]=useState('')
 async function publish(method='GET'){
  try{const state=await api('templates',method,undefined,'/deployment');setPublishing(state.state)}catch{setPublishing('unavailable')}
 }
 const [page,nav]=useState('Overview'),[data,update]=useState({}),[busy,wait]=useState(false),[q,search]=useState(''),[tab,filter]=useState('All'),[time,stamp]=useState(null)
 function visit(p){if(window.studioDirty)return alert("Wait for your draft to save before leaving.");nav(p);search('');filter('All')}
 function logout(reason=''){if(!reason&&window.studioDirty)return alert("Wait for your draft to save before leaving.");read('logout').catch(()=>{});close(reason)}
 async function refresh(){
  wait(true)
  publish()
  const list=await Promise.allSettled(feeds.map(f=>read(f)))
  if(list.some(x=>x.reason===401))return logout('Session expired. Sign in again.')
  update(Object.fromEntries(feeds.map((f,i)=>[f,list[i].value||null])))
  stamp(Date.now());wait(false)
 }
 useEffect(()=>{refresh();const id=setTimeout(()=>logout('Session ended.'),1800000);return()=>clearTimeout(id)},[])
 const active=data.templates?.filter(x=>x.isEnabled).length
 const cards=[['Templates',data.templates,'Templates',active==null?'':active+' enabled'],['Legacy orders',data.orders,'Orders','Neon'],['Automated orders',data.automated,'Orders','Latest 50 at most'],['Coupons',data.coupons,'Coupons','All campaigns']]
 const orders=[...(data.orders||[]).map(x=>({source:'Legacy',ref:x.id,title:x.templateName,amount:x.amount,status:x.status,payment:x.paymentStatus,when:x.createdAt})),...(data.automated||[]).map(x=>({source:'Automated',ref:x.gateway||'Pending',title:x.coupon||'—',amount:x.amount/100,status:x.live?'Published':x.paid?'Publishing pending':'Unpublished',payment:x.amount===0?'Free':x.paid?'Verified':'Unverified',when:x.created_at}))].sort((a,b)=>Date.parse(b.when)-Date.parse(a.when))
 const status=c=>c.archived?'Archived':Date.parse(c.ends_at)<=Date.now()?'Expired':c.paused?'Paused':Date.parse(c.starts_at)>Date.now()?'Scheduled':'Active'
 const names=c=>(c.templates||[]).map(id=>data.templates?.find(x=>String(x.id)===String(id))?.name||'#'+id).join(', ')
 const options={Templates:['Enabled','Disabled','Archived'],Orders:['Legacy','Automated'],Coupons:['Active','Scheduled','Expired','Paused','Archived']}
 const match=(s,...fields)=>(tab==='All'||tab===s)&&fields.join(' ').toLowerCase().includes(q.trim().toLowerCase())
 const templates=(data.templates||[]).map(t=>({...t,meta:data.summary?.find(r=>r.id===t.id)})).filter(t=>match(t.meta?.archived?'Archived':t.isEnabled?'Enabled':'Disabled',t.name,t.occasion,t.slug,t.id)&&(tab==='Archived'||!t.meta?.archived))
 const shown=orders.filter(o=>match(o.source,o.ref,o.title,o.status,o.payment))
 const coupons=(data.coupons||[]).filter(c=>match(status(c),c.code,names(c)))
 return <><aside>{brand}<small>WORKSPACE</small>{Object.entries(sections).map(([n,Icon])=><button key={n} className={page===n?'active':''} onClick={()=>visit(n)}><Icon/>{n}</button>)}<footer>{user.fullName}</footer><button onClick={()=>logout()}><LogOut/>Sign out</button></aside>
 <main><header>Studio / {page}<span className="badge">{page==='Studio'?'Private drafts':local?'Local demo':'Management'}</span></header><section>{page==="Partners"?<Partners templates={data.templates||[]} coupons={data.coupons||[]}/>:page==="Studio"?<Studio listed={data.templates} refreshPanel={refresh} go={()=>visit("Templates")}/>:<>
 <div className="row heading"><h1>{page}</h1>{page==="Templates"&&<button className="primary" onClick={()=>visit("Studio")}>Add template · ZIP</button>}<button className="line" onClick={refresh} disabled={busy}><RefreshCw/>{busy?'Loading…':'Refresh'}</button></div>
 <p role="status">{time?'Last checked '+date(time)+' IST':'Retrieving admin records…'}</p>
 {cards.filter(([,rows])=>rows===null).map(([name])=><p role="alert" key={name}>{name} unavailable. Refresh to retry.</p>)}
 {page==="Coupons"&&<Partners passes templates={data.templates||[]} coupons={data.coupons||[]}/>}{page==='Overview'?<><div className="grid">{cards.map(([title,items,sec,detail])=><article key={title}><strong>{title}</strong><h1>{items?.length??'—'}</h1><small>{detail}</small><button onClick={()=>{visit(sec);if(sec==='Orders')filter(title.split(' ')[0])}}>View <ArrowRight/></button></article>)}</div><h2>Recent orders</h2></>:<div className="tools row">{page!=="Orders"&&<Controls key={page} kind={page.toLowerCase()} templates={data.templates||[]} refresh={refresh}/>}{['All',...options[page]].map(x=><button key={x} className={tab===x?'sel':''} onClick={()=>filter(x)}>{x}</button>)}<input type="search" placeholder={'Search '+page.toLowerCase()} value={q} onChange={e=>search(e.target.value)}/></div>}
 {page==='Templates'&&<div className="row demo"><small>Website publishing · {publishing||'Checking…'}</small><button className="line" onClick={()=>{if(confirm('Request a website rebuild?'))publish('POST')}}>Retry publishing</button></div>}
 {page==='Templates'&&<Library {...{templates,refresh,money}} all={data.templates||[]} coupons={data.coupons} available={!!data.summary}/>} 
 {page==='Coupons'&&coupons.map(c=><article key={c.code}><div className="row"><h2>{c.code} · {c.percent}%</h2><span className="badge">{status(c)}</span></div><p>{c.auto_apply?'Automatic':'Code only'} · {date(c.starts_at)} – {date(c.ends_at)} IST</p><small>{names(c)}</small><Controls kind="coupons" row={c} refresh={refresh} templates={data.templates||[]}/></article>)}
 {(page==='Orders'||page==='Overview')&&<><p>Latest 50 automated records at most. Legacy rows show the design, automated rows show the coupon.</p>
 <div className="table"><table><thead><tr>{['Source','Reference','Design / coupon','Total','Payment','Delivery','Created · IST'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>
 {shown.slice(0,page==='Orders'?undefined:5).map((o,i)=><tr key={o.source+o.ref+i}><td>{o.source}</td><td>{o.ref}</td><td>{o.title}</td><td>{money(o.amount)}</td><td>{o.payment}</td><td>{o.status}{page==="Orders"&&o.source==="Legacy"&&o.payment==="PAID"&&["PAID","IN_PROGRESS","READY"].includes(o.status)&&<Controls kind="orders" row={{id:o.ref,status:o.status}} refresh={refresh}/>}</td><td>{date(o.when)}</td></tr>)}</tbody></table></div></>}
 {!busy&&page!=='Overview'&&!(page==='Orders'?shown:page==='Templates'?templates:coupons).length&&<p>No matching records in the loaded data.</p>}
 </>}</section></main></>
}
createRoot(document.getElementById('root')).render(<App/>)
