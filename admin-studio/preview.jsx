import {Generated,Gate,startValues,renderFields} from './manifest.jsx'
import {lockerDoc} from './zip.jsx'
import React,{useState as state} from 'react'
const examples={recipientName:'Aanya',message:'I still smile when I think about that afternoon on the train.',senderName:'Vansh',date:'14 February'}
const letter=(n=1)=>`<style>body{background:#fffbef;text-align:center;color:#672331;margin:0;padding:32px 18px;font-family:Georgia}h1{font-size:clamp(30px,6vw,46px);font-style:italic;font-weight:400}img{width:68%;max-width:280px;aspect-ratio:1.35;object-fit:cover;border:9px solid white;box-shadow:0 5px 24px #40201022;transform:rotate(-4deg);margin:12px}p{max-width:330px;margin:24px auto;line-height:1.6;white-space:pre-line;overflow-wrap:anywhere}small{letter-spacing:4px}</style><small>♡ &nbsp; {{date}}</small><h1>Dear {{recipientName}},</h1>${Array.from({length:n},(_,i)=>'<img src="{{photo'+(i+1)+'}}">').join('')}<p>{{message}}</p>With love, {{senderName}}`
const tags=s=>Array.from(new Set(Array.from(s.matchAll(/{{(\w+)}}/g),m=>m[1])))
const isPhoto=k=>/^photo[1-9]\d*$/.test(k)
const label=k=>k.replace(/([A-Z]|\d+)/g,' $1').replace(/^./,c=>c.toUpperCase())
const escape=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
export function Frame({t,values={},phone}){
if(t.original)return <img className="cover" src={t.art} alt={t.name}/>
const doc=t.schema?renderFields(t,values,escape):t.locker?lockerDoc(t.html,values):t.html.replace(/{{(\w+)}}/g,(_,k)=>escape(values[k]??(isPhoto(k)?location.origin+'/admin/studio/sample.webp':examples[k]||label(k))))
const code=values[t.schema?.find(f=>f.type==='password')?.key]||''
return <Gate code={code} key={code}><iframe title="Customer preview" className={phone?'phone':''} sandbox={t.zip?"allow-scripts":""} referrerPolicy="no-referrer" srcDoc={`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src ${t.zip?"'unsafe-inline'":"'none'"}; img-src data: ${location.origin}; media-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">`+doc}/></Gate>
}
export function Inputs({t,values,set}){
if(t.schema)return <Generated {...{t,values,set}}/>
return tags(t.html).filter(k=>!t.fixed.includes(k)).map(k=><label key={k}>{label(k)}{isPhoto(k)?<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{
const f=e.target.files[0];if(!f)return;if(f.size>4000000)return alert('Choose a photo under 4 MB')
const r=new FileReader();r.onload=()=>set(old=>({...old,[k]:r.result}));r.readAsDataURL(f)
}}/>: <input value={values[k]??examples[k]??label(k)} onChange={e=>set({...values,[k]:e.target.value})}/>}</label>)
}
