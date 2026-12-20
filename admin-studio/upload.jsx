import React,{useState} from 'react'
import {UploadCloud} from 'lucide-react'

export async function manage(action,body={}){
 const r=await fetch('/api/admin/studio',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,management:true,action})})
 const data=await r.json().catch(()=>null)
 if(!r.ok||!data)throw Error(data?.error||'Studio unavailable. Try again.')
 return data
}
export function Drop({label,accept='.zip',choose,disabled}){
 const [over,hover]=useState(false)
 return <label className={'dropZone '+(over?'over':'')} onDragOver={e=>{e.preventDefault();hover(true)}} onDragLeave={()=>hover(false)}
 onDrop={e=>{e.preventDefault();hover(false);if(!disabled&&e.dataTransfer.files[0])choose(e.dataTransfer.files[0])}}>
 <UploadCloud/>{label}<small>Drop here or choose a file</small>
 <input type="file" accept={accept} disabled={disabled} onChange={e=>{if(e.target.files[0])choose(e.target.files[0]);e.target.value=''}}/></label>
}
export async function readZip(file){
 if(!/\.zip$/i.test(file.name)||file.size>2000000)throw Error('Choose a ZIP up to 2 MB.')
 return new Promise((resolve,reject)=>{
  const r=new FileReader()
  r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=()=>reject(Error('Cannot open ZIP.'));r.readAsDataURL(file)
 })
}
export function Cover({value,onChange,pending}){
 const [status,msg]=useState('')
 async function choose(file){
  pending(true);msg('Uploading…')
  try{
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8000000)throw Error('Choose JPEG, PNG or WebP up to 8 MB.')
   const img=await createImageBitmap(file),scale=Math.min(1,1500/Math.max(img.width,img.height))
   const canvas=document.createElement('canvas')
   canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale))
   const ctx=canvas.getContext('2d')
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height)
   ctx.drawImage(img,0,0,canvas.width,canvas.height);img.close()
   const result=await manage('cover',{archive:canvas.toDataURL('image/jpeg',0.86).split(',')[1]})
   onChange('https://www.chermo.in'+result.path)
   msg('Uploaded. Save changes to use this cover.')
  }catch(e){msg(e.message)}finally{pending(false)}
 }
 return <><Drop label="Upload cover" accept="image/jpeg,image/png,image/webp" choose={choose} disabled={status==='Uploading…'}/>
 <small role="status">{status}</small>
 <label>Cover image URL<input name="previewImageUrl" type="url" value={value} onChange={e=>onChange(e.target.value)}/></label>
 {value&&/^https?:/.test(value)&&<img className="coverMini" src={localCover(value)} referrerPolicy="no-referrer" alt="Cover preview"/>}</>
}
export const localCover=url=>url?.replace('https://www.chermo.in/api/v2/studio-cover/','/api/v2/studio-cover/')
