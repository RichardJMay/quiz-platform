'use client'

import {useRef,useState,type FormEvent} from 'react'
import s from './waitlist.module.css'

import { AccountDialog } from './AccountDialog'

export default function Waitlist({onClose,onLogin}:{onClose:()=>void;onLogin?:()=>void}){
  const pending=useRef(false)
  const [busy,setBusy]=useState(false)
  const [sent,setSent]=useState(false)
  const [error,setError]=useState('')
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    if(pending.current)return
    const data=new FormData(e.currentTarget)
    pending.current=true
    setBusy(true)
    setError('')
    try {
      const res=await fetch('/api/waitlist',{
        method:'POST',headers:{'Content-Type':'application/json'},
        credentials:'omit',referrerPolicy:'strict-origin',
        body:JSON.stringify({email:data.get('email'),consent:data.has('consent'),website:data.get('website')})
      })
      if(res.status===204)setSent(true)
      else if(res.status===400)setError('Check your email address and tick the box below.')
      else setError('We couldn’t save your request. Please try again shortly.')
    }catch{setError('We couldn’t reach the waitlist. Check your connection and try again.')}
    finally{pending.current=false;setBusy(false)}
  }
  return <AccountDialog heading="beta-heading" onClose={onClose}>
    <div aria-live="polite">
      <h2 id="beta-heading">{sent?'You’re on the list.':'We’re in beta.'}</h2>
      <p>{sent?'We’ll email you when a place opens up.':'Access is by invitation while we test the platform. Join the waitlist and we’ll email you when a place opens up.'}</p>
    </div>
    {sent?<button className={s.join} type="button" onClick={onClose}>Done</button>:
      <form onSubmit={submit}>
        <label className={s.label} htmlFor="beta-email">Email address</label>
        <input className={s.email} id="beta-email" type="email" name="email" autoComplete="email" placeholder="you@example.com" required maxLength={254}/>
        <input hidden aria-hidden="true" type="text" tabIndex={-1} autoComplete="off" name="website"/>
        <label className={s.check}><input name="consent" type="checkbox" required/>
          <span>I’m 18 or over and would like an email about beta access.</span></label>
        {error&&<p role="alert">{error}</p>}
        <button className={s.join} disabled={busy} type="submit">{busy?'Saving…':'Join the beta waitlist →'}</button>
        <small>Leave the list at any time. <a href="/privacy#waitlist" target="_blank" rel="noopener noreferrer">Privacy notice ↗</a></small>
      </form>}
    {onLogin&&<button className={s.login} type="button" onClick={onLogin}>Already have access? <b>Log in</b></button>}
  </AccountDialog>
}
