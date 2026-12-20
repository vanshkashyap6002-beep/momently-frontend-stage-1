import {Cover} from './upload.jsx'
import React,{useState} from 'react'

const routes={templates:'templates/admin',coupons:'admin/coupons',automated:'admin/locker-orders'}
export async function api(feed,method='GET',body,path=''){
 const url='/api/'+(routes[feed]||'admin/'+feed)+path
 const r=await fetch(url,{method,cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 const data=await r.json().catch(()=>null)
 if(!r.ok||!data)throw Object.assign(Error(data?.error||'Request failed. Refresh and retry.'),{status:r.status})
 return data
}
const ist=x=>x?new Date(Date.parse(x)+19800000).toISOString().slice(0,19):''
export default function Controls({kind,row={},templates=[],refresh,stage}){
 const [uploading,setUploading]=useState(false)
 const [cover,setCover]=useState(row.previewImageUrl||'')
 const [open,edit]=useState(false),[error,warn]=useState(''),[busy,wait]=useState(false)
 const coupon=kind==='coupons',order=kind==='orders',existing=!!row.id
 const path=existing?'/'+encodeURIComponent(row.id)+(order?'/status':''):''
 async function submit(method,body,message){
  if(busy||!confirm(message))return
  wait(true);warn('')
  try{
   if(!stage&&!existing&&!coupon&&!order&&body.slug?.startsWith('studio-'))throw Error('Import the ZIP to register a Studio design.')
   if(stage){
    const {slug}=await stage()
    body.slug=slug
    body.previewSeed='https://www.chermo.in/studio?template='+slug
   }
   await api(kind,method,body,path)
   edit(false);await refresh()
  }catch(e){warn(e.message)}finally{wait(false)}
 }
 function save(e){
  e.preventDefault()
  const form=new FormData(e.currentTarget),values=Object.fromEntries(form)
  if(order)return submit('PATCH',values,'Update order '+row.id+' to '+values.status+'?')
  const body=coupon?{...values,percent:Number(values.percent),autoApply:form.has('autoApply'),templates:form.getAll('templates'),revision:row.revision,
   startsAt:values.startsAt+'+05:30',endsAt:values.endsAt+'+05:30'}:
   {...values,price:Number(values.price),isEnabled:existing&&row.isEnabled}
  submit(existing?'PUT':'POST',body,existing?'Save changes to '+(row.code||row.name)+'?':coupon?'Create this scheduled offer?':'Create a disabled listing? Enable it separately in Templates.')
 }
 function field(key,label,required=false,type='text',value=row[key]??''){
  return <label key={key}>{label}<input name={key} required={required} type={type} defaultValue={value} readOnly={key==='slug'&&existing}
   min={type==='number'?1:undefined} max={key==='percent'?99:undefined} step={type==='datetime-local'?1:undefined}/></label>
 }
 if(row.archived)return null
 return <div className="controls">
 <button disabled={busy||uploading} onClick={()=>{warn('');setCover(row.previewImageUrl||'');edit(!open)}}>{open?'Cancel':stage?'Create listing':order?'Update status':existing?(coupon?'Edit':'Edit details'):coupon?'New coupon':'Add manually'}</button>
 {!open&&existing&&!order&&(coupon?[row.paused?'resume':'pause','archive'].map(action=><button key={action} disabled={busy} onClick={()=>submit('PATCH',{action,revision:row.revision},action+' '+row.code+'?')}>{action}</button>):
 <button disabled={busy} onClick={()=>submit('PUT',{isEnabled:!row.isEnabled},(row.isEnabled?'Disable ':'Enable ')+row.name+'?')}>{row.isEnabled?'Disable':'Enable'}</button>)}
 
 {open&&<form onSubmit={save}>
 {order?<label>Manual workflow<select name="status" defaultValue={row.status}>{['IN_PROGRESS','READY'].map(s=><option key={s}>{s}</option>)}</select></label>:coupon?<>{field('code','Coupon code',true)}{field('percent','Discount %',true,'number')}
 {field('startsAt','Starts · IST',true,'datetime-local',ist(row.starts_at))}{field('endsAt','Ends · IST',true,'datetime-local',ist(row.ends_at))}
 <label><input name="autoApply" type="checkbox" defaultChecked={row.auto_apply}/> Apply automatically</label>
 <fieldset><legend>Eligible templates</legend>{templates.map(t=><label key={t.id}><input type="checkbox" name="templates" value={t.id} defaultChecked={row.templates?.includes(t.id)}/>{t.name}</label>)}</fieldset></>:
 <>{field('name','Template name',true)}{!stage&&field('slug','URL slug',true)}{field('price','Price in ₹',true,'number')}{field('occasion','Occasion',true)}
 <label>Accent<select name="accent" defaultValue={row.accent||'birthday'}>{[...new Set(['birthday','anniversary','proposal','wedding',row.accent].filter(Boolean))].map(x=><option key={x}>{x}</option>)}</select></label>{field('creatorName','Creator',true,'text',row.creatorName||'CHERMO')}
 <Cover pending={setUploading} value={cover} onChange={setCover}/>{!stage&&field('previewSeed','Demo address',true)}
 {['theme','style','mood','shortDescription','description'].map(k=><label key={k}>{k}<textarea name={k} defaultValue={row[k]||''}/></label>)}
 {!existing&&<p>Starts disabled. Only the original ZIP design and its defaults go into a Studio listing.</p>}</>}
 <button className="line" disabled={busy||uploading||coupon&&(!templates.length||row.templates?.some(id=>!templates.some(t=>t.id===id)))}>Save changes</button>
 </form>}
 {error&&<p role="alert">{error}</p>}
 </div>
}
