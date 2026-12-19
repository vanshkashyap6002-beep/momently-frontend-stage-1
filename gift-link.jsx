import React,{useEffect,useState} from 'react'
import {request} from './checkout.jsx'
import {slugPattern} from './server/v2/gift.mjs'

export const randomSlug=()=>'gift-'+crypto.randomUUID().replaceAll('-','').slice(0,10)

export function LinkField({id,alias,change}){
  const [message,setMessage]=useState('')
  useEffect(()=>{
    setMessage('')
    if(!slugPattern.test(alias)||['localhost','127.0.0.1'].includes(location.hostname))return
    let active=true
    const timer=setTimeout(async()=>{
      try{
        const {available}=await request('link',{id,alias,checkOnly:true})
        if(active)setMessage(available?'Available now':'That name is taken. Try another.')
      }catch{if(active)setMessage('Couldn’t check availability.')}
    },550)
    return ()=>{active=false;clearTimeout(timer)}
  },[id,alias])
  return <div className="linkField">
    <label>Gift link · /m/<input maxLength={52} value={alias} autoCapitalize="none" spellCheck={false} onChange={e=>change(e.target.value.toLowerCase())}/></label>
    <small role="status">{slugPattern.test(alias)?message:'Use letters, numbers and single hyphens.'}</small>
    <button type="button" onClick={()=>change(randomSlug())}>Generate a name</button>
    <small>We add a private key to the end. Share the full link only with your recipient.</small>
  </div>
}

export function AliasEditor({item,Share}){
  const [path,setPath]=useState(item.sharePath||'/m/'+item.slug)
  const [open,setOpen]=useState(false)
  const current=path.split('/')[2]
  const [alias,change]=useState(current),[busy,setBusy]=useState(false),[error,fail]=useState('')
  async function submit(event){
    event.preventDefault()
    const panel=event.currentTarget.closest('details')
    setBusy(true);fail('')
    try{
      const {link}=await request('link',{id:item.id,alias})
      setPath(link)
      panel.open=false
    }catch(err){fail(err.message)}
    finally{setBusy(false)}
  }
  return <>
    <Share path={path} name={item.name} key={path}/>
    {path.split('/')[3]&&<details className="rename" onToggle={e=>setOpen(e.currentTarget.open)}>
      <summary>Customize link</summary>
      {open&&<form onSubmit={submit}><fieldset disabled={busy}>
        <LinkField id={item.id} alias={alias} change={change}/>
        <p>Your original link stays active. If you replace a custom link, send the new one to your recipient.</p>
        {error&&<p role="alert">{error}</p>}
        <button className="outline" disabled={alias===current||!slugPattern.test(alias)}>{busy?'Saving…':'Update link'}</button>
      </fieldset></form>}
    </details>}
  </>
}
