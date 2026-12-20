import {Drop} from './upload.jsx'
import Controls from './controls.jsx'
import React,{useEffect,useRef,useState} from 'react'
import {Frame,Inputs} from './preview.jsx'
import {LockerForm} from './zip.jsx'
import {startValues} from './manifest.jsx'
import {Upload,Smartphone,Monitor} from 'lucide-react'

export default function Studio({listed,refreshPanel,go}){
 const [mode,setMode]=useState('Connecting…'),[items,list]=useState([]),[error,warn]=useState(''),[busy,wait]=useState(false),[draft,show]=useState(null)
 async function call(body){
  const r=await fetch('/api/admin/studio',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  const data=await r.json()
  if(!r.ok)throw Error(data.error||'Session expired. Sign in again.')
  return data
 }
 async function run(fn){
  warn('');wait(true)
  try{await fn()}catch(e){warn(e.message)}finally{wait(false)}
 }
 function refresh(){run(async()=>{
  const state=await call({action:'list'})
  setMode(state.mode)
  list(await Promise.all(state.items.map(id=>call({action:'info',id}))))
 })}
 useEffect(refresh,[])
 async function open(id,rev){show(await call({action:'open',id,rev}))}
 function upload(source){run(async()=>{
  const file=await source
  if(file.size>2000000)throw Error('Limit the ZIP to 2 MB.')
  const archive=await new Promise((resolve,reject)=>{
   const r=new FileReader()
   r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=()=>reject(Error('File read failed.'));r.readAsDataURL(file)
  })
  const result=await call({action:'import',title:file.name.replace(/\.zip$/i,'').slice(0,100),archive})
  await open(result.id)
 })}
 return <><div className="row heading"><h1>Template studio</h1><span className="badge">{mode}</span></div>
 {error&&<p role="alert">{error}</p>}
 {draft?<Editor key={draft.id+':'+draft.version} {...{draft,call,busy,listed,refreshPanel,go}} switchTo={n=>run(()=>open(draft.id,n))} back={()=>{show(null);refresh()}}/>:
 <><article className="importBox"><h2>Bring a design to life</h2><p>Import a trusted ZIP with HTML, CSS, JavaScript and optional chermo.json. A new private draft is created each time. Nothing goes live.</p>
 <Drop label="Choose ZIP" choose={upload} disabled={busy}/>
 </article>
 <div className="row"><h2>Private drafts</h2><button disabled={busy} onClick={refresh}>{busy?'Working…':'Refresh drafts'}</button></div>
 {items.map(x=><article key={x.id} className="row"><div><strong>{x.title||'Untitled'}</strong><small>Revision {x.rev}</small></div><button className="line" disabled={busy||!x.rev} onClick={()=>run(()=>open(x.id))}>Open draft</button></article>)}</>}
 </>
}
function Editor({draft,call,back,switchTo,busy,listed,refreshPanel,go}){
 const t=draft.design
 const [values,setValues]=useState(()=>({...startValues(t.schema),...draft.values})),[title,name]=useState(draft.title),[phone,size]=useState(false)
 const [rev,setRev]=useState(draft.rev),[status,report]=useState('Saved'),[history,choose]=useState(draft.version)
 const queue=useRef({rev:draft.rev,seq:0,active:false}).current
 function mark(){window.studioDirty=true;queue.seq++;report('Saving…')}
 function set(fn){mark();setValues(fn)}
 async function flush(){
  if(queue.active||!queue.next)return
  queue.active=true
  report('Saving…')
  while(queue.next){
   const job=queue.next;queue.next=null
   try{
    const r=await call({action:'save',id:draft.id,rev:queue.rev,...job})
    queue.rev=r.rev;setRev(r.rev);choose(r.rev)
    if(job.seq===queue.seq){window.studioDirty=false;report('Saved')}
   }catch(e){queue.next=queue.next||job;report('Save failed · '+e.message);break}
  }
  queue.active=false
 }
 useEffect(()=>{
  if(!queue.seq)return
  const copy={...values}
  for(const field of t.schema||[])if(field.type==='password')delete copy[field.key]
  queue.next={values:copy,title,seq:queue.seq}
  const timer=setTimeout(flush,750)
  return ()=>clearTimeout(timer)
 },[values,title])
 useEffect(()=>{
  const leave=e=>{if(window.studioDirty){e.preventDefault();e.returnValue=''}}
  window.addEventListener('beforeunload',leave)
  return ()=>{window.removeEventListener('beforeunload',leave);window.studioDirty=false}
 },[])
 const blocked=busy||status!=='Saved'
 return <><div className="row demo"><button disabled={blocked} onClick={back}>← Drafts</button>
 <strong role="status">{status} · v{rev}</strong>
 {status.startsWith('Save failed')&&<><button onClick={flush}>Retry</button><button onClick={()=>{if(confirm('Discard unsaved changes?'))back()}}>Discard edits</button></>}
 <select aria-label="Version history" disabled={blocked} value={history} onChange={e=>switchTo(Number(e.target.value))}>{Array.from({length:rev},(_,i)=><option key={i} value={rev-i}>Version {rev-i}</option>)}</select></div>
 {history<rev&&<p>Earlier version. Editing creates a new revision.</p>}
 {t.schema&&listed&&!listed.some(x=>x.slug==="studio-"+draft.id)&&!blocked&&history===rev&&<Controls kind="templates" row={{name:title}} stage={()=>call({action:"stage",id:draft.id,rev})} refresh={async()=>{await refreshPanel();go()}}/>}<div className="builder"><article><label>Design name<input maxLength={100} value={title} onChange={e=>{mark();name(e.target.value)}}/></label>
 <p>Changes save privately. Surprise codes stay in this tab only.</p>
 {t.locker?<LockerForm {...{values,set}}/>:<Inputs {...{t,values,set}}/>}</article>
 <div className="preview"><div className="row"><strong>{t.locker?'Code '+(values.date||'2000-12-25').slice(8)+(values.date||'2000-12-25').slice(5,7):'Customer preview'}</strong>
 <button aria-label="Desktop" onClick={()=>size(false)}><Monitor/></button><button aria-label="Phone" onClick={()=>size(true)}><Smartphone/></button></div>
 <Frame {...{t,values,phone}}/></div></div></>
}

