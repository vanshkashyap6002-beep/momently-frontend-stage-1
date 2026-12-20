import React,{useState} from 'react'
const types=['text','textarea','date','countdown','dropdown','number','photo','music','password']
const defaults={number:0,dropdown:'First choice',date:'2026-01-01'}
export function Fields({fields,change}){
 const [key,setKey]=useState(''),[type,setType]=useState('text'),[error,warn]=useState('')
 function add(){
  const name=key.trim()
  if(!/^[a-z][A-Za-z0-9]*$/.test(name)||name in Object.prototype||fields.some(f=>f.key===name))return warn('Use a unique key like favouritePlace.')
  if((type==='photo')!==/^photo[1-9]\d*$/.test(name))return warn('Photo keys must be photo1, photo2, etc.')
  if(['music','password'].includes(type)&&fields.some(f=>f.type===type))return warn('Only one '+type+' is supported.')
  change([...fields,{type,key:name,label:name,default:defaults[type],options:type==='dropdown'?['First choice']:undefined}])
  warn('');setKey('')
 }
 return <div className="fieldList"><p>Keys connect the editor to the design. New fields appear at the end of the gift. Media slots follow the ZIP.</p>
 {fields.map((f,i)=>{
  const patch=delta=>change(fields.map(x=>x===f?{...f,...delta}:x))
  const shift=n=>{const copy=[...fields];copy.splice(i,1);copy.splice(i+n,0,f);change(copy)}
  return <details key={f.key}><summary>{f.label||f.key} <small>{f.type}</small></summary>
  <small>{'{{'+f.key+'}}'}</small>
  <label>Label<input value={f.label} maxLength={100} onChange={e=>patch({label:e.target.value})}/></label>
  {f.type==='dropdown'&&<label>Choices, one per line<textarea value={f.options.join('\n')} onChange={e=>{const options=e.target.value.split('\n');patch({options,default:options.includes(f.default)?f.default:options[0]})}}/></label>}
  {!['photo','music','password'].includes(f.type)&&<label>Initial value<input type={f.type==='countdown'?'datetime-local':['date','number'].includes(f.type)?f.type:'text'} value={f.default??''} onChange={e=>patch({default:f.type==='number'?Number(e.target.value):e.target.value})}/></label>}
  {!['music','photo','password'].includes(f.type)&&<label><input type="checkbox" checked={!!f.required} onChange={e=>patch({required:e.target.checked})}/> Required</label>}
  <div className="row"><button disabled={!i} onClick={()=>shift(-1)}>↑ Up</button><button disabled={i===fields.length-1} onClick={()=>shift(1)}>↓ Down</button>
  {!['photo','music'].includes(f.type)&&<button disabled={fields.length===1} onClick={()=>change(fields.filter(x=>x!==f))}>Remove</button>}</div></details>
 })}
 <h3>Add a field</h3><label>Field key<input placeholder="favouritePlace" value={key} onChange={e=>setKey(e.target.value)}/></label>
 <select aria-label="Field type" value={type} onChange={e=>setType(e.target.value)}>{types.map(t=><option key={t}>{t}</option>)}</select>
 <button className="line" onClick={add}>Add field</button>{error&&<p role="alert">{error}</p>}</div>
}
