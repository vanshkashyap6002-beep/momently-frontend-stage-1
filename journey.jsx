import {imported,customDemo,customEditor} from './custom-gift.jsx'
import {prepare} from './browser-editions.mjs'
import {trackGift} from './gift-funnel.mjs'
import React,{useState,useEffect,useMemo,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {ArrowRight,LockKeyhole,Copy,Eye,Plus,Check} from 'lucide-react'
import {request} from './checkout.jsx'
import Editor from './main.jsx'
import {renderGift,templates,templateFor} from './server/v2/gift.mjs'
import Recovery from './recovery.jsx'
import {AliasEditor,randomSlug} from './gift-link.jsx'
import './journey.css'
import './gift-studio.css'
import GiftQR from './gift-qr.jsx'
import {LoadingGift} from './gift-motion.jsx'

export async function fileData(blob){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(reader.result)
    reader.onerror=()=>reject(Error('Cannot read this file.'))
    reader.readAsDataURL(blob)
  })
}
const editPath=slug=>slug==='the-locker'?'/edit':'/edit?template='+encodeURIComponent(slug)
const artwork=slug=>imported(slug)?'/admin/studio/sample.webp':slug==='the-locker'?'/the-locker.webp':'/assets/template-previews/'+(slug==='the-gift-you-almost-forgot'?'christmas':slug)+'.webp'
async function sample(template){
  const paths=template==='the-unfolding'?[]:
    template==='summer-album'?['coast','town','detail','sea','sunset'].map(n=>'/album-samples/'+n+'.jpg'):
    template==='autumn-album-golden-hours'?Array.from({length:10},(_,i)=>'/album-samples/photo-'+String(i+1).padStart(2,'0')+'.jpg'):
    template==='winter-album'
    ? Array.from({length:10},(_,i)=>'/winter-samples/photo-'+String(i+1).padStart(2,'0')+'.jpg')
    : ['/train-afternoon.webp','/print-1.webp','/print-3.webp']
  if(template==='the-gift-you-almost-forgot'){
    paths.push('/winter-samples/photo-03.jpg','/winter-samples/photo-06.jpg','/winter-samples/photo-09.jpg')
  }
  if(template==='the-little-box')paths.push('/winter-samples/photo-03.jpg','/winter-samples/photo-06.jpg')
  const signal=AbortSignal.timeout(45000)
  const photos=await Promise.all(paths.map(async path=>{
    const response=await fetch(path,{signal})
    if(!response.ok)throw Error('Sample photos couldn’t load. Please try again.')
    return fileData(await response.blob())
  }))
  return {template,name:'Ananya',message:template==='the-unfolding'?"not listening when it mattered most.\nhow much it cost you to keep bringing it up.\nto actually hear you next time.":'My favourite place is wherever you are.',closing:template==='the-unfolding'?'Can we start again?':'I hope this year brings you as much joy as you bring me.',cake:'chocolate',date:'2026-12-25',photos,samples:true,captions:photos.map(()=>''),music:null,musicName:'',slug:randomSlug()}
}
function Header({email}){
  return <header className="top"><a href="/"><strong>CHERMO</strong></a>
    <div className="row"><a href="/my-gifts">My Gifts</a>
    {email&&<button onClick={async()=>{await request('auth/logout',{});location.replace('/studio')}}>Sign out</button>}</div></header>
}
function Login({next,cloud,google,template}){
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
  return <div className="loginPage" style={{'--login-art':'url('+artwork(template)+')'}}><form className="paper" onSubmit={submit}>
    <div className="eyebrow"><LockKeyhole/> {next.startsWith('/edit')?(templates[template]?.name||'Personalized gift'):'My Gifts'}</div>
    <h1>{register?'Create an account':'Sign in'}</h1>
    <p>{next.startsWith('/edit')?'Your gift is waiting. We’ll save your edits as you go.':'Return to your private drafts and published gifts.'}</p>
    {google&&<button type="button" className="outline" disabled={busy} onClick={withGoogle}>Continue with Google</button>}
    <label>Email<input type="email" required name="email" autoComplete="email"/></label>
    <label>Password<input required type="password" minLength={8} maxLength={128} name="password" autoComplete={register?'new-password':'current-password'}/></label>
    <small>{cloud?'Supabase Auth · Use an email you can verify and a password of 8 or more characters.':'V2 local accounts only. Use a test email and a separate password of at least 8 characters.'}</small>
    {confirm&&<p role="status">Check your inbox. Confirm your email, then return to this tab and sign in to continue.</p>}
    {error&&<p role="alert">{error}</p>}
    <button className="primary" disabled={busy}>{register?'Create account':'Sign in'} <ArrowRight/></button>
    {cloud&&!register&&<Recovery/>}
    <button className="back" type="button" onClick={()=>{mode(!register);setError('')}}>{register?'Already registered? Sign in':'New here? Create account'}</button>
  </form></div>
}
function Share({path,name}){
  const [label,set]=useState('Copy Link')
  const url=location.origin+path
  return <><div className="share"><a href={url}>{url}</a><button className="outline" onClick={async()=>{
    try{await navigator.clipboard.writeText(url);set('Copied')}catch{set('Select and copy the link')}
  }}><span aria-live="polite">{label==='Copied'?<Check className="giftCheck"/>:<Copy/>} {label}</span></button></div><GiftQR key={url} url={url} name={name}/></>
}
function Gifts({items}){
  return <section className="shelf"><div className="row"><h1>My Gifts</h1><a className="outline" href="/studio">Try Demo</a></div>
    <p>Drafts are private. {location.hostname==='localhost'?'Published links work on this computer only.':'Anyone with a published link can open that gift.'}</p>
    {!items.length&&<a className="primary openGift" href="/edit">Make your first Locker</a>}
    {items.map(item=><article key={item.id} className="entry">
      <img src={artwork(templateFor(item))} alt=""/>
      <div><div className="eyebrow">{item.live?(item.rev===item.approved?'Published':'Published · private changes'):item.paid?'Paid · publishing pending':item.approved?'Checkout started':'Private draft'}</div>
      <h2>{item.name||'Untitled'}{item.template&&' · '+(templates[templateFor(item)]?.name||'Studio gift')}</h2>
      {item.live===1&&<AliasEditor item={item} Share={Share}/>}
      <a href={'/edit?id='+item.id}>{item.approved&&!item.live?'Check payment & resume':item.live?'Edit gift':'Continue editing'} →</a></div>
    </article>)}
  </section>
}
function Demo({shell,gift,listing}){
  useEffect(()=>{trackGift('gift_demo')},[])
  const template=templateFor(gift)
  return <div className="experience"><div className="ribbon"><span>Try Demo {template==='the-locker'&&<b>· Code 2512</b>}</span>
    <a className="primary" href={editPath(listing||template)}>Make It Mine <ArrowRight/></a></div>
    <iframe title={(templates[template]?.name||'Personalized gift')+' demo'} srcDoc={renderGift(shell,gift)}/></div>
}
function DemoHeader({account}){
  const [email,setEmail]=useState(null)
  useEffect(()=>{account.then(setEmail)},[account])
  return <Header email={email}/>
}
async function start(){
  const path=location.pathname,params=new URLSearchParams(location.search)
  if(path==='/my-gifts'&&params.has('recover'))return <Recovery reset/>
  const listing=params.get('template')||'the-locker'
  const fresh=['/studio','/studio.html','/edit'].includes(path)&&!params.has('id')
  const managed=typeof __STUDIO_RELEASES__!=='undefined'&&__STUDIO_RELEASES__
  const key=params.get('sample')
  if(managed&&path==='/studio'&&Object.hasOwn(templates,key)){
    const [shell,gift]=await Promise.all([prepare(key),sample(key)])
    return <iframe title="Sample" sandbox="allow-scripts" style={{height:'100dvh',width:'100%',border:0}} srcDoc={renderGift(shell,gift)}/>
  }
  const template=fresh&&managed?(await request('edition?slug='+encodeURIComponent(listing))).key:listing
  if(!imported(template)&&!Object.hasOwn(templates,template))throw Error('This design is unavailable. Choose another template.')
  document.title=(path==='/my-gifts'?'My Gifts':(templates[template]?.name||'Personalized gift'))+' · CHERMO'
  if(['/studio','/studio.html'].includes(path)){
    if(imported(template))return customDemo(listing)
    const account=request('auth/me').then(user=>user.email).catch(()=>null)
    const [shell,gift]=await Promise.all([prepare(template),sample(template)])
    return <><DemoHeader account={account}/><Demo shell={shell} gift={gift} listing={listing}/></>
  }
  const {email,cloud,google}=await request('auth/me')
  const id=params.get('id')
  const withHeader=view=><><Header email={email}/>{view}</>
  if(!email)return withHeader(<Login template={template} cloud={cloud} google={google} next={path==='/edit'?path+location.search:'/my-gifts'}/>)
  if(path==='/edit'){
    let data
    if(id)data=await request('draft?id='+encodeURIComponent(id))
    else if(imported(template))return withHeader(await customEditor(listing,null,Share))
    else{
      const [gift,shell]=await Promise.all([sample(template),prepare(template)])
      if(listing!==template)gift.listing=listing
      data={gift,...await request('save',{patch:gift})}
      data.shell=shell
      history.replaceState(null,'','/edit?id='+data.id)
    }
    if(imported(data.gift.template))return withHeader(await customEditor(data.gift.template,data,Share))
    document.title=templates[templateFor(data.gift)].name+' · CHERMO'
    return <Editor initial={data} shell={data.shell??await prepare(templateFor(data.gift))} share={(path,name)=><Share path={path} name={name}/>}/>
  }
  return withHeader(<Gifts items={await request('drafts')}/>)
}
const root=createRoot(document.getElementById('root'))
const loading=setTimeout(()=>root.render(<LoadingGift/>),180)
start().then(view=>root.render(view)).catch(err=>root.render(<div className="shelf">
  <p role="alert">{err.message}</p>
  <button className="primary" onClick={()=>location.reload()}>Try again</button> <a href="/my-gifts">My Gifts</a>
</div>)).finally(()=>clearTimeout(loading))

