import {Envelope} from './gift-motion.jsx'
import {trackGift} from './gift-funnel.mjs'
import React,{useState,useEffect,useRef} from 'react'
import {Eye,LockKeyhole,Music2,Plus,X,Check} from 'lucide-react'
import '@fontsource/dm-sans/latin-400.css'
import '@fontsource/dm-sans/latin-600.css'
import '@fontsource/playfair-display/latin-500.css'
import '@fontsource/caveat/latin-500.css'
import './style.css'

import Checkout,{request} from './checkout.jsx'
import {renderGift,photoLimit,validGift,flavours,slugPattern,templates,templateFor} from './server/v2/gift.mjs'
import {LinkField} from './gift-link.jsx'
import Live from './live.jsx'
import './studio.css'

async function fileData(blob){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(reader.result)
    reader.onerror=()=>reject(Error('Cannot read this file.'))
    reader.readAsDataURL(blob)
  })
}

function useDraft(initial){
  const latest=useRef(initial.gift),saved=useRef(initial.gift),rev=useRef(initial.rev)
  const queue=useRef(null),timer=useRef(null)
  const [gift,set]=useState(initial.gift),[status,report]=useState('Saved privately')
  async function flush(){
    clearTimeout(timer.current)
    if(queue.current)return queue.current
    if(latest.current===saved.current)return rev.current
    report('Saving…')
    queue.current=(async()=>{
      try{
        while(saved.current!==latest.current){
          const current=latest.current
          const patch=Object.fromEntries(Object.entries(current).filter(([k,v])=>saved.current[k]!==v))
          if(Object.keys(patch).length){
            const result=await request('save',{id:initial.id,rev:rev.current,patch})
            rev.current=result.rev
          }
          saved.current=current
        }
        report('Saved privately')
        return rev.current
      }catch(err){report(err.message);throw err}
      finally{queue.current=null}
    })()
    try{return await queue.current}finally{queue.current=null}
  }
  function change(fields){
    latest.current={...latest.current,...fields}
    set(latest.current)
    report('Saving…')
    clearTimeout(timer.current)
    timer.current=setTimeout(()=>flush().catch(()=>{}),320)
  }
  useEffect(()=>{
    const warn=e=>{if(latest.current!==saved.current){e.preventDefault();e.returnValue=''}}
    const hide=()=>{if(document.hidden)flush().catch(()=>{})}
    window.addEventListener('beforeunload',warn)
    document.addEventListener('visibilitychange',hide)
    return ()=>{clearTimeout(timer.current);window.removeEventListener('beforeunload',warn);document.removeEventListener('visibilitychange',hide)}
  },[])
  return {gift,change,flush,status}
}

export default function Editor({initial,shell,share}){
  const {gift,change,flush,status}=useDraft(initial)
  const {name,date,message,closing,cake,photos,captions,music,musicName,slug,samples}=gift
  const [index,select]=useState(0),[error,fail]=useState(''),[busy,setBusy]=useState(false)
  const template=templateFor(gift)
  const limit=photoLimit(template)
  const locker=template==='the-locker'
  const [scene,see]=useState(locker?'Locker':'Cover')
  const pending=initial.order&&!initial.order.live
  const [screen,show]=useState(pending?'checkout':'edit')
  useEffect(()=>{
    if(!initial.order && (screen==='edit'||screen==='preview'))trackGift(screen==='edit'?'gift_editor':'gift_review')
  },[screen,initial.order])
  const [approved,approve]=useState(initial)
  const [sharePath,setSharePath]=useState(initial.order?.sharePath)
  const code=date.slice(8)+date.slice(5,7)
  const edit=(key,scene)=>({value:gift[key],onFocus:()=>see(scene),onChange:e=>{change({[key]:e.target.value});see(scene);fail('')}})
  const go=screen=>{show(screen);window.scrollTo(0,0)}
  async function navigate(e){
    e.preventDefault()
    const href=e.currentTarget.href
    try{await flush();location.assign(href)}catch(err){fail(err.message)}
  }
  async function preview(){
    fail('')
    if(limit===0&&message.split('\n').filter(p=>p.trim()).length!==3)return fail('Complete all three parts of your letter.')
    if(!validGift(gift))return fail('Fill in the name, date and both messages first.')
    if(!slugPattern.test(slug))return fail('Choose a link with lowercase letters, digits or single hyphens.')
    setBusy(true)
    try{
      const rev=await flush()
      approve({...initial,gift,rev})
      go('preview')
    }catch(err){fail(err.message)}
    finally{setBusy(false)}
  }
  async function upload(e,audio=false){
    const files=Array.from(e.target.files)
    e.target.value=''
    if(!files.length)return
    fail('');setBusy(true)
    try{
      const base=samples?[]:photos
      if(!audio&&base.length+files.length>limit)throw Error('Choose up to '+limit+' photos.')
      const added=[]
      for(const f of files){
        const allowed=audio?['audio/mpeg','audio/mp4','audio/wav','audio/x-wav','audio/ogg']:['image/jpeg','image/png','image/webp']
        if(!allowed.includes(f.type)||!f.size||f.size>10485760)throw Error('Choose a supported file up to 10 MB.')
        const data=await fileData(f)
        if(!audio){const img=new Image();img.src=data;await img.decode()}
        added.push(data)
      }
      const fields=audio?{music:added[0],musicName:files[0].name}:{photos:[...base,...added],captions:[...(samples?[]:captions),...added.map(()=>'')],samples:false}
      if(JSON.stringify({...gift,...fields}).length>26*1024*1024-8192)throw Error('Choose smaller files (19 MB combined).')
      change(fields)
      if(!audio){select(base.length);see('Photos')}
    }catch(err){fail(err.message)}
    finally{setBusy(false)}
  }
  const back=()=>pending?location.assign('/my-gifts'):go('edit')
  const locked=!!initial.order?.live
  return <>
    <header className="top"><a href="/" onClick={navigate}><strong>CHERMO</strong></a>
      {screen==='edit'&&<div className="saveState" role="status">{status==='Saved privately'?<><Check/> {status}</>:status==='Saving…'?status:<button onClick={()=>flush().catch(()=>{})}>Save failed · retry</button>}</div>}
      <a href="/my-gifts" onClick={navigate}>My Gifts</a></header>
    {screen==='edit'&&<main className="workspace">
      <section className="editor">
        <div className="eyebrow"><LockKeyhole/> {templates[template].name}</div>
        <h1>Make it yours.</h1><small className="steps"><b>1 · Personalize</b>　2 · Review　3 · Share</small>
        <p>{locked?'Your edits stay private until you publish changes.':'Each edit saves privately. Only you can see this draft.'}</p>
        <fieldset disabled={busy}>
          <div className="pair">
            <label>Recipient’s name<input maxLength={24} {...edit('name',locker?'Locker':'Cover')}/></label>
            <label>{locker?'Birthday':'Special date'}<input type="date" {...edit('date',locker?'Locker':'Cover')}/></label>
          </div>
          {limit===0?["I'm sorry for","What I didn't see was","What I promise"].map((label,i)=><label key={label}>{label}<input maxLength={210} value={message.split('\n')[i]||''} onFocus={()=>see('Letter')} onChange={e=>{const parts=message.split('\n');parts[i]=e.target.value;change({message:parts.join('\n')})}}/></label>):<label>Your letter<textarea rows={3} maxLength={650} {...edit('message','Letter')}/></label>}
          {limit>0&&<>
          <div className="row"><b>Photos {(template==='winter-album'||template==='the-gift-you-almost-forgot')&&(samples?'· Up to '+limit:photos.length+' / '+limit)}</b>{samples?<small>Add yours to replace samples</small>:photos.length>1&&<button onClick={()=>{
            change({photos:photos.filter((_,i)=>i!==index),captions:captions.filter((_,i)=>i!==index)});select(0);see('Photos')
          }}>Remove selected</button>}</div>
          <div className="thumbs">{photos.map((p,i)=><button key={i} aria-pressed={i===index} aria-label={'View photo '+(i+1)} onClick={()=>{select(i);see('Photos')}}><img key={p} src={p} alt=""/></button>)}
          {(samples||photos.length<limit)&&<label className="add"><Plus/><input type="file" aria-label="Add photos" multiple accept="image/png,image/jpeg,image/webp" onChange={e=>upload(e)}/></label>}</div>
          <label>Caption for photo {index+1}<input placeholder="What do you remember?" value={captions[index]} maxLength={110} onFocus={()=>see('Photos')} onChange={e=>change({captions:captions.map((c,i)=>index===i?e.target.value:c)})}/></label>
          </>}<label>{locker?'Birthday wish':'Closing note'}<textarea rows={2} maxLength={350} {...edit('closing','Wish')}/></label>
          {locker&&<label>Cake flavour<select {...edit('cake','Cake')}>{flavours.map(f=><option key={f}>{f}</option>)}</select></label>}
          <div className="music"><Music2/><label>{musicName||'Add music'}<input type="file" aria-label="Choose music" accept="audio/mpeg,audio/mp4,audio/wav,audio/ogg" onChange={e=>upload(e,true)}/></label>
          {music?<button aria-label="Remove music" onClick={()=>change({music:null,musicName:''})}><X/></button>:<small>Optional</small>}</div>
          {music&&<audio controls src={music}/>}
          {locked?<small>Change the published link in My Gifts.</small>:<LinkField id={initial.id} alias={slug} change={value=>change({slug:value})}/>}
          
        </fieldset>
        {error&&<p role="alert">{error}</p>}
        {!['Saving…','Saved privately'].includes(status)&&<p role="alert">{status}</p>}
      </section>
      <Live error={error} {...{gift,scene,index,code,preview,shell}} setScene={see} disabled={busy}/>
    </main>}
    {screen==='preview'&&<div className="experience"><div className="ribbon">
      <button onClick={back}>← Edit</button><b>Review{locker?' · '+code:''}</b>
      <button className="primary" onClick={()=>go('checkout')}>{locked?'Review changes':'Continue to payment'}</button></div>
      <iframe title="Preview My Gift" srcDoc={renderGift(shell,approved.gift)}/></div>}
    {screen==='checkout'&&<section className="paper"><Checkout draft={approved} back={back} done={path=>{setSharePath(path);go('share')}}/></section>}
    {screen==='share'&&<section className="paper"><Envelope/><h1>For {approved.gift.name}, with love.</h1><p>{locker&&'Open the gift with '+code+'. '}Anyone with the link can see the gift without signing in. {location.hostname==='localhost'&&'Local links work on this computer only.'}</p>{sharePath&&share(sharePath,approved.gift.name)}
      <a href="/my-gifts">My Gifts →</a></section>}
  </>
}
