import React,{useState} from 'react'
import Controls from './controls.jsx'
import {Drop,manage,readZip,localCover} from './upload.jsx'
import {Fields} from './fields.jsx'
import {Frame,Inputs} from './preview.jsx'
import {startValues} from './manifest.jsx'
import './library.css'

function Design({item,back,refresh}){
 const [record,show]=useState(item.record),[archive,zip]=useState(''),[fields,change]=useState(item.record.design.schema||undefined)
 const [values,set]=useState(()=>startValues(fields)),[phone,size]=useState(false),[checked,check]=useState(false)
 const [busy,wait]=useState(false),[error,warn]=useState('')
 const {versions,design}=record,head=versions[0],id=item.id,rev=head.revision
 async function run(fn){
  wait(true);warn('')
  try{await fn()}catch(e){warn(e.message)}finally{wait(false)}
 }
 function preview(design){
  show({versions,design});change(design.schema||undefined);set(startValues(design.schema||undefined))
 }
 function upload(file){run(async()=>{
  const data=await readZip(file)
  const {design}=await manage('inspect',{archive:data})
  preview(design);zip(data);check(true)
 })}
 function publish(version){
  const restore=version!=null
  if(!confirm((restore?'Restore v'+version:'Publish this design')+' for '+item.name+'? Existing gifts and drafts keep their design.'))return
  run(async()=>{
   await manage(restore?'restoreVersion':'release',{id,rev,version,fields,archive})
   await refresh();back()
  })
 }
 return <div className="workshop">
 <div className="row"><button disabled={busy} onClick={()=>back()}>← Templates</button><h2>{item.name} · v{rev}</h2></div>
 <p>Changes apply to new gifts only. Preview answers are samples. Publish to save design changes.</p>
 <div className="builder"><article>
 <fieldset disabled={busy}>
 <Drop label="Replace design ZIP" disabled={busy} choose={upload}/>
 {fields?<><details><summary>Try customer inputs</summary><Inputs t={design} values={values} set={set}/></details>
 <Fields fields={fields} change={next=>{change(next);check(false)}}/>
 <button className="line" onClick={()=>run(async()=>{preview((await manage('checkFields',{id,rev,archive,fields})).design);check(true)})}>Check compatibility</button></>:<p>{design.manual?'This listing uses an external preview.':'This original has fixed fields and animations.'} Upload a ZIP with chermo.json to customize its fields.</p>}
 {checked&&<p role="status">Compatible · {fields?fields.length+' fields · '+fields.filter(f=>f.type==='photo').length+' photos':'Original Locker'}. Review the preview before publishing.</p>}
 {error&&<p role="alert">{error}</p>}
 <button className="primary" disabled={!checked} onClick={()=>publish()}>Publish version</button>
 <h3>Version history</h3>
 {versions.map(v=><div key={v.revision} className="row"><strong>v{v.revision} · {v.note}</strong>
 {v.created_at&&<small>{new Date(v.created_at).toLocaleString('en-IN')}</small>}
 {v.revision!==rev&&<button onClick={()=>publish(v.revision)}>Restore v{v.revision}</button>}</div>)}
 </fieldset></article>
 <div className="preview"><div className="row">{['Desktop','Mobile'].map((label,i)=><button key={label} className={phone===!!i?'sel':''} onClick={()=>size(!!i)}>{label}</button>)}</div>
 {design.manual?<a href={/^https:\/\//.test(item.previewSeed)?item.previewSeed:undefined} target="_blank" rel="noreferrer">External preview ↗</a>:design.native?<iframe title="Original design" className={phone?'phone':''} src={'/studio?sample='+encodeURIComponent(design.native)}/>:<Frame t={design} values={values} phone={phone}/>}</div>
 </div></div>
}

const originals=new Set(['the-locker','the-bloom','the-gift-you-almost-forgot','house-of-us-3d','the-unfolding','the-receipt-of-us','the-little-box','a-diya-for-you','winter-album','summer-album','autumn-album-golden-hours'])
function artwork(t){
 if(t.previewImageUrl)return localCover(t.previewImageUrl)
 const key=t.meta?.design_key||t.slug
 if(key==='the-locker')return '/the-locker.webp'
 if(!originals.has(key))return '/admin/studio/sample.webp'
 return '/assets/template-previews/'+(key==='the-gift-you-almost-forgot'?'christmas':key)+'.webp'
}
export default function Library({templates,all,coupons,money,available,refresh}){
 const [item,open]=useState(null),[busy,wait]=useState(false),[error,warn]=useState('')
 async function action(t,op,prompt){
  if(prompt&&!confirm(prompt+' '+t.name+'?'))return
  wait(true);warn('')
  try{
   const result=await manage(op,{id:t.id,rev:t.meta.revision})
   if(op==='inspectListing')open({...t,record:result})
   else await refresh()
  }catch(e){warn(e.message)}finally{wait(false)}
 }
 if(item)return <Design item={item} refresh={refresh} back={()=>open(null)}/>
 return <>
 {!available&&<p role="alert">Version history is unavailable. Refresh before managing designs.</p>}
 {error&&<p role="alert">{error}</p>}
 <div className="collection">{templates.map(t=>{
  const m=t.meta,auto=m?.automated,offers=coupons?.filter(c=>!c.archived&&c.templates?.includes(t.id))
  return <article className="card" key={t.id}>
  {<img className="art" alt="" loading="lazy" src={artwork(t)} onError={e=>e.currentTarget.hidden=true} referrerPolicy="no-referrer"/>}
  <div className="row"><span className="badge">{m?.archived?'Archived':t.isEnabled?'Enabled':'Disabled'}</span>{m&&<span>v{m.revision}</span>}<strong>{money(t.price)}</strong></div>
  <h2>{t.name}</h2><small>{t.slug}</small><p>{[t.occasion,t.shortDescription||t.theme].filter(Boolean).join(' · ')}</p>
  {m&&<p className="sales">{auto?m.paid+Number(auto.paid):m.paid} paid · {money((m.gross+Number(auto?.gross||0))/100)} gross{!auto&&' (legacy only)'}</p>}
  {m&&!m.archived&&<><Controls kind="templates" row={t} refresh={refresh}/>
  <div className="row"><button disabled={busy} className="primary" onClick={()=>action(t,'inspectListing')}>Edit design</button>
  {t.isEnabled&&<a href={originals.has(m.design_key)||m.design_key.startsWith('studio-')?'/studio?template='+encodeURIComponent(t.slug):/^https:\/\//.test(t.previewSeed)?t.previewSeed:undefined} target="_blank" rel="noreferrer">Try Demo ↗</a>}
  <button disabled={busy} onClick={()=>action(t,'duplicate','Create a disabled copy without coupons of')}>Duplicate</button>
  <button disabled={busy} onClick={()=>action(t,'archive','Hide and archive')}>Archive</button></div>
  {offers&&<details><summary>Coupons ({offers.length})</summary>{offers.map(c=><div key={c.id}><strong>{c.code} · {c.percent}%</strong><Controls kind="coupons" row={c} templates={all} refresh={refresh}/></div>)}<Controls kind="coupons" row={{templates:[t.id]}} templates={all} refresh={refresh}/></details>}</>}
  {m?.archived&&<button disabled={busy} onClick={()=>action(t,'restore','Restore as disabled')}>Restore</button>}
  </article>
 })}</div></>
}

