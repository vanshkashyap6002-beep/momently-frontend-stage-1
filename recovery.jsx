import React,{useState} from 'react'
import {request} from './checkout.jsx'

export default function Recovery({reset=false}){
  const [message,setMessage]=useState(''),[busy,setBusy]=useState(false)
  const [code]=useState(()=>new URLSearchParams(location.search).get('code'))
  async function submit(event){
    event.preventDefault()
    const values=new FormData(event.currentTarget.form||event.currentTarget)
    setBusy(true)
    try{
      if(reset){
        await request('reset',{code,password:values.get('password')})
        location.replace('/my-gifts')
      }else{
        await request('recovery',{email:values.get('email')})
        setMessage('If your account exists, open the reset email in this browser within 15 minutes.')
      }
    }catch(err){setMessage(err.message)}
    finally{setBusy(false)}
  }
  const notice=<p role="status">{message}</p>
  if(!reset)return <>
    <button type="button" disabled={busy} onClick={submit}>Forgot password?</button>
    {message&&notice}
  </>
  return <div className="loginPage"><form className="paper" onSubmit={submit}>
    <h1>Choose a new password</h1>
    {code?<><label>New password<input type="password" name="password" minLength={8} maxLength={128} required autoComplete="new-password"/></label>
      <button className="primary" disabled={busy}>Save password</button></>:<p>This link is incomplete. Please request a new email.</p>}
    {notice}<a href="/my-gifts">Back to sign in</a>
  </form></div>
}
