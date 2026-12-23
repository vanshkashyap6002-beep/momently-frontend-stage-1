import {trackGift} from './gift-funnel.mjs'
import React,{useEffect,useRef,useState} from 'react'
import {Frame} from './admin-studio/preview.jsx'
import {Generated,startValues} from './admin-studio/manifest.jsx'
import Checkout,{request} from './checkout.jsx'
import {randomSlug} from './gift-link.jsx'
import './custom-gift.css'

export const imported=s=>/^studio-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(s)
const design=slug=>request('design?slug='+encodeURIComponent(slug))
export async function customDemo(slug){
 const t=await design(slug)
 trackGift('gift_demo')
 return <div className="experience"><div className="ribbon">Try Demo<a className="primary" href={'/edit?template='+slug}>Make It Mine</a></div>
 <Frame t={t} values={startValues(t.schema)}/></div>
}
function pack(t,values,template,slug){
 const fields={},photos=[],captions=[]
 let music=null
 for(const {key,type} of t.schema){
  const value=values[key]
  if(type==='photo'){
   if(value){photos.push(value);captions.push(key)}
  }else if(type==='music')music=value||null
  else fields[key]=value
 }
 const name=String(fields.recipientName||fields.name||'My gift').slice(0,80)
 return {template,fields,photos,captions,name,slug,music,musicName:'',samples:false}
}
export async function customEditor(template,data,Share){
 const t=data?.design??await design(template)
 const values=startValues(t.schema)
 if(!data){
  const gift=pack(t,values,t.designKey||template,randomSlug())
  if(template!==gift.template)gift.listing=template
  data={gift,...await request('save',{patch:gift})}
  history.replaceState(null,'','/edit?id='+data.id)
 }else{
  Object.assign(values,data.gift.fields)
  data.gift.captions.forEach((k,i)=>{values[k]=data.gift.photos[i]})
  for(const f of t.schema)if(f.type==='music')values[f.key]=data.gift.music
 }
 return <Custom {...{t,data,values,Share}}/>
}
function Custom({t,data,values,Share}){
 const [v,set]=useState(values),[stage,go]=useState(data.order&&!data.order.live?'checkout':'edit')
 const [status,report]=useState('Saved'),[link,done]=useState('')
 useEffect(()=>{
  if(!data.order && stage!=='checkout')trackGift(stage==='edit'?'gift_editor':'gift_review')
 },[stage,data.order])
 const queue=useRef({draft:data}).current
 async function flush(){
  if(queue.active)return
  queue.active=true
  while(queue.pending){
   const gift=queue.pending
   queue.pending=null
   const {id,rev,gift:old}=queue.draft
   const patch={...gift}
   if(old.music===gift.music)delete patch.music
   if(old.photos.length===gift.photos.length&&old.photos.every((p,i)=>gift.photos[i]===p))delete patch.photos
   try{
    const result=await request('save',{id,rev,patch})
    queue.draft={...queue.draft,...result,gift}
    if(!queue.pending)report('Saved')
   }catch(e){queue.pending??=gift;report('Save failed · '+e.message);break}
  }
  queue.active=false
 }
 useEffect(()=>{
  if(v===values)return
  const {template,slug}=data.gift
  queue.pending=pack(t,v,template,slug)
  const timer=setTimeout(flush,650)
  return ()=>clearTimeout(timer)
 },[v])
 useEffect(()=>{
  if(status==='Saved')return
  function leave(e){e.preventDefault();e.returnValue=''}
  window.addEventListener('beforeunload',leave)
  return ()=>window.removeEventListener('beforeunload',leave)
 },[status])
 const ready=t.schema.every(f=>!(f.type==='photo'||f.required||['countdown','number'].includes(f.type))||String(v[f.key]??'').trim())
 if(link)return <section className="shelf"><h1>Your gift is ready</h1><Share path={link} name={queue.draft.gift.name}/></section>
 if(stage==='checkout')return <section className="shelf"><Checkout draft={queue.draft} back={()=>data.order&&!data.order.live?location.assign('/my-gifts'):location.reload()} done={done}/><a href="/my-gifts">My Gifts</a></section>
 const edit=stage==='edit'
 return <div className={'customGift '+(edit?'editing':'')}>
 {edit&&<section><h2>Make it yours</h2><div role="status">{status}</div>
 {status.startsWith('Save failed')&&<button onClick={flush}>Retry save</button>}
 <Generated t={t} values={v} set={fn=>{report('Saving…');set(fn)}}/>
 {!ready&&<p>Fill required fields and add all photos to continue.</p>}
 <button className="primary" disabled={status!=='Saved'||!ready} onClick={()=>go('review')}>Review my gift</button></section>}
 <div>{!edit&&<div className="row"><button onClick={()=>go('edit')}>Back to editing</button><button className="primary" onClick={()=>go('checkout')}>Continue to checkout</button></div>}
 <Frame t={t} values={v}/></div></div>
}
