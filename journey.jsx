import React,{useState,useEffect,useMemo,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {ArrowRight,LockKeyhole,Copy,Eye,Plus,Check} from 'lucide-react'
import {request} from './checkout.jsx'
import Editor from './main.jsx'
import {renderGift} from './server/v2/gift.mjs'
import './journey.css'

export async function fileData(blob){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(reader.result)
    reader.onerror=()=>reject(Error('Cannot read this file.'))
    reader.readAsDataURL(blob)
  })
}
async function sample(){
  const photos=await Promise.all(['train-afternoon','print-1','print-3'].map(async name=>fileData(await (await fetch('/'+name+'.webp')).blob())))
  return {name:'Ananya',message:'My favourite place is wherever you are.',closing:'I hope this year brings you as much joy as you bring me.',cake:'chocolate',date:'2026-12-25',photos,samples:true,captions:['','',''],music:null,musicName:'',slug:'gift-'+crypto.randomUUID().replaceAll('-','').slice(0,18)}
}
function Header({email}){
  return <header className="top"><a href="/"><strong>CHERMO</strong></a>
    <div className="row"><a href="/my-gifts">My Gifts</a>
    {email&&<button onClick={async()=>{await request('auth/logout',{});location.replace('/studio')}}>Sign out</button>}</div></header>
}
function Login({next,cloud,google}){
  const [confirm,setConfirm]=useState(false)
  const [register,mode]=useState(location.pathname==='/signup')
  const [error,setError]=useState(location.search==='?signin=retry'?'Google sign-in didn’t finish. Please try again.':''),[busy,setBusy]=useState(false)
  async function withGoogle(){
    setBusy(true)
    try{location.assign((await request('google',{next})).url)}
    catch(err){setError(err.message);setBusy(false)}
  }
  async function submit(e){
    e.preventDefault()
    const data=Object.fromEntries(new FormData(e.currentTarget))
    setBusy(true)
    try{
      setError('')
      const result=await request(register?'signup':'login',data)
      if(result.confirm){mode(false);setConfirm(true);setBusy(false);return}
      location.replace(next)
    }
    catch(err){setError(err.message);setBusy(false)}
  }
  return <div className="loginPage"><form className="paper" onSubmit={submit}>
    <div className="eyebrow"><LockKeyhole/> The Locker</div>
    <h1>{register?'Create an account':'Sign in'}</h1>
    <p>{next==='/edit'?'Your birthday locker is waiting. We’ll save your edits as you go.':'Return to your private drafts and published gifts.'}</p>
    {google&&<button type="button" className="outline" disabled={busy} onClick={withGoogle}>Continue with Google</button>}
    <label>Email<input type="email" required name="email" autoComplete="email"/></label>
    <label>Password<input required type="password" minLength={8} maxLength={128} name="password" autoComplete={register?'new-password':'current-password'}/></label>
    <small>{cloud?'Supabase Auth · Use an email you can verify and a password of 8 or more characters.':'V2 local accounts only. Use a test email and a separate password of at least 8 characters.'}</small>
    {confirm&&<p role="status">Check your inbox. Confirm your email, then return to this tab and sign in to continue.</p>}
    {error&&<p role="alert">{error}</p>}
    <button className="primary" disabled={busy}>{register?'Create account':'Sign in'} <ArrowRight/></button>
    <button className="back" type="button" onClick={()=>{mode(!register);setError('')}}>{register?'Already registered? Sign in':'New here? Create account'}</button>
  </form></div>
}
function Share({path}){
  const [label,set]=useState('Copy Link')
  const url=location.origin+path
  return <div className="share"><a href={url}>{url}</a><button className="outline" onClick={async()=>{
    try{await navigator.clipboard.writeText(url);set('Copied')}catch{set('Select and copy the link')}
  }}><Copy/>{label}</button></div>
}
function Gifts({items}){
  return <section className="shelf"><div className="row"><h1>My Gifts</h1><a className="outline" href="/studio">Try Demo</a></div>
    <p>Drafts are private. {location.hostname==='localhost'?'Published links work on this computer only.':'Anyone with a published link can open that gift.'}</p>
    {!items.length&&<a className="primary openGift" href="/edit">Make your first Locker</a>}
    {items.map(item=><article key={item.id} className="entry">
      <img src="/the-locker.webp" alt=""/>
      <div><div className="eyebrow">{item.live?(item.rev===item.approved?'Published':'Published · private changes'):item.paid?'Paid · publishing pending':item.approved?'Checkout started':'Private draft'}</div>
      <h2>{item.name||'Untitled'} · The Locker</h2>
      {item.live===1&&<Share path={item.sharePath||"/m/"+item.slug}/>}
      <a href={'/edit?id='+item.id}>{item.approved&&!item.live?'Check payment & resume':item.live?'Edit gift':'Continue editing'} →</a></div>
    </article>)}
  </section>
}
function Demo({shell,gift}){
  return <div className="experience"><div className="ribbon"><span>Try Demo <b>· Code 2512</b></span>
    <a className="primary" href="/edit">Make It Mine <ArrowRight/></a></div>
    <iframe title="The Locker demo" srcDoc={renderGift(shell,gift)}/></div>
}
async function start(){
  const path=location.pathname,params=new URLSearchParams(location.search)
  const {email,cloud,google}=await request('auth/me')
  const shell=()=>fetch('/locker-shell.txt').then(r=>r.text())
  const id=params.get('id')
  const withHeader=view=><><Header email={email}/>{view}</>
  if(['/studio','/studio.html'].includes(path))return withHeader(<Demo shell={await shell()} gift={await sample()}/>)
  if(!email)return withHeader(<Login cloud={cloud} google={google} next={path==='/edit'?path+location.search:'/my-gifts'}/>)
  if(path==='/edit'){
    let data
    if(id)data=await request('draft?id='+encodeURIComponent(id))
    else{
      const gift=await sample()
      data={gift,...await request('save',{patch:gift})}
      history.replaceState(null,'','/edit?id='+data.id)
    }
    return <Editor initial={data} shell={await shell()} share={path=><Share path={path}/>}/>
  }
  return withHeader(<Gifts items={await request('drafts')}/>)
}
const root=createRoot(document.getElementById('root'))
const loading=setTimeout(()=>root.render(<div className="shelf" role="status">Getting your memories ready… This can take a minute.</div>),600)
start().then(view=>root.render(view)).catch(err=>root.render(<div className="shelf">
  <p role="alert">{err.message}</p>
  <button className="primary" onClick={()=>location.reload()}>Try again</button> <a href="/my-gifts">My Gifts</a>
</div>)).finally(()=>clearTimeout(loading))

