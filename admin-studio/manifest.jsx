import React,{useState} from 'react'
export function startValues(schema=[]){
 const later=new Date(Date.now()+86400000+19800000).toISOString().slice(0,16)
 return Object.fromEntries(schema.map(f=>[f.key,f.default??(f.type==='countdown'?later:'')]))
}

function Upload({music,change}){
 const [error,warn]=useState('')
 const accept=music?'audio/mpeg,audio/wav,audio/x-wav,audio/ogg':'image/jpeg,image/png,image/webp'
 return <><input type="file" accept={accept} onChange={e=>{
 const f=e.target.files[0]
 warn('')
 if(!f)return
 if(!accept.split(',').includes(f.type)||f.size>(music?8000000:4000000)){warn(music?'Choose MP3, WAV or Ogg up to 8 MB.':'Choose JPEG, PNG or WebP up to 4 MB.');return}
 const reader=new FileReader()
 reader.onload=()=>change(reader.result)
 reader.onerror=()=>warn('Cannot read file.')
 reader.readAsDataURL(f)
 }}/>{error&&<small role="alert">{error}</small>}</>
}
export function Generated({t,values,set}){
 return t.schema.filter(f=>!t.fixed.includes(f.key)).map(({key:k,type,label,options})=>{
 const change=v=>set(old=>({...old,[k]:v}))
 const props={value:values[k]??'',onChange:e=>change(e.target.value)}
 return <label key={k}>{label}{type==='countdown'?' · IST':''}
 {type==='music'||type==='photo'?<Upload music={type==='music'} change={change}/>:
 type==='dropdown'?<select {...props}>{options.map(x=><option key={x}>{x}</option>)}</select>:
 type==='textarea'?<textarea {...props}/>:
 <input type={type==='countdown'?'datetime-local':type} {...props} autoComplete="off"/>}
 {type==='password'&&<small>Optional surprise code only. Never use a real password.</small>}</label>
 })
}

export function renderFields(t,values,escape){
 const schema=new Map(t.schema.map(f=>[f.key,f.type]))
 const html=t.html.replace(/{{(\w+)}}/g,(_,k)=>{
 const type=schema.get(k),v=values[k]
 if(type==='countdown')return '<span data-chermo-clock="'+(v?Date.parse(v+'+05:30'):0)+'"></span>'
 if(type==='photo'&&!v)return location.origin+'/admin/studio/sample.webp'
 return escape(v??'')
 })
 return html+'<script>document.querySelectorAll("audio").forEach(a=>{if(!a.getAttribute("src")){a.removeAttribute("src");a.hidden=true}});document.querySelectorAll("[data-chermo-clock]").forEach(el=>{function tick(){const n=Math.max(0,Math.ceil((Number(el.dataset.chermoClock)-Date.now())/1000));el.textContent=n?Math.floor(n/86400)+"d "+[Math.floor(n/3600)%24,Math.floor(n/60)%60,n%60].map(x=>String(x).padStart(2,"0")).join(":"):"It’s time!";return n}if(tick()){const id=setInterval(()=>{if(!tick())clearInterval(id)},1000)}})</script>'
}
export function Gate({code,children}){
 const [open,unlock]=useState(false),[error,warn]=useState(false)
 if(!code||open)return children
 return <form className="gate" onSubmit={e=>{e.preventDefault();if(e.target.elements.pin.value===code)unlock(true);else warn(true)}}>
 <h2>A little surprise for you</h2><label>Enter gift code<input required name="pin" type="password" autoComplete="off"/></label>
 {error&&<p role="alert">That code didn’t match.</p>}<button className="primary">Unlock gift</button></form>
}
