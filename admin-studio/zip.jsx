import React from 'react'
import {renderGift,flavours} from '../server/v2/gift.mjs'
export function LockerForm({values:v,set}){
 const field=(k,value)=>set(prev=>({...prev,[k]:value}))
 return <><h2>Personalize The Locker</h2><p>Changes restart the preview. The code is the day and month.</p>
 {Object.entries(defaults).map(([k,val])=><label key={k}>{k==='date'?'Birthday':k}{k==='cake'?<select value={v[k]??val} onChange={e=>field(k,e.target.value)}>{flavours.map(x=><option key={x}>{x}</option>)}</select>:<input type={k==='date'?'date':'text'} value={v[k]??val} onChange={e=>field(k,e.target.value)}/>}</label>)}
 {photos.map((url,i)=><label key={i}>Photo {i+1}<img src={v['photo'+i]||url} width="60" height="42" style={{objectFit:'cover',verticalAlign:'middle',marginLeft:16}}/><input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{
 const f=e.target.files[0];if(!f)return;if(f.size>4000000)return alert('Choose a photo under 4 MB')
 const r=new FileReader();r.onload=()=>field('photo'+i,r.result);r.readAsDataURL(f)
 }}/><input placeholder="Caption" value={v['caption'+i]||''} onChange={e=>field('caption'+i,e.target.value)}/></label>)}</>
}
const defaults={name:'Aanya',date:'2000-12-25',message:'Every day with you is a favourite memory.',closing:'May all your wishes come true.',cake:'chocolate'}
const photos=Array.from({length:6},(_,i)=>location.origin+'/admin/studio/memory'+i+'.jpg')
export function lockerDoc(shell,v){
 return renderGift(shell,{...defaults,...v,date:v.date||defaults.date,photos:photos.map((url,i)=>v['photo'+i]||url),captions:photos.map((_,i)=>v['caption'+i]||'Memory '+(i+1)),music:null})
}
