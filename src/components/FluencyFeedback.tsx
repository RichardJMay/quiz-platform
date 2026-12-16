'use client'
import { useRef, useState } from 'react'
import { Flag } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { betaMode } from '@/lib/beta'
import { issues,itemKey,toggle,type Flagged,type Item } from '@/lib/fluency-feedback'
import s from './fluency-feedback.module.css'

function requestId(){
  if(typeof crypto.randomUUID==='function')return crypto.randomUUID()
  const bytes=crypto.getRandomValues(new Uint8Array(16))
  bytes[6]=(bytes[6]&15)|64
  bytes[8]=(bytes[8]&63)|128
  return Array.from(bytes,(v,i)=>([4,6,8,10].includes(i)?'-':'')+v.toString(16).padStart(2,'0')).join('')
}

export function useFluencyFeedback(){
  const [items,setItems]=useState<Flagged[]>([])
  function flag(item:Item,disabled=false){
    if(!betaMode)return null
    const marked=items.some(x=>itemKey(x)===itemKey(item))
    return <button type="button" className={s.flag} disabled={disabled} aria-pressed={marked}
      onMouseDown={e=>e.preventDefault()} onClick={()=>{
        const id=requestId()
        setItems(old=>toggle(old,item,id))
      }}>
      <Flag size={17} fill={marked?'currentColor':'none'} aria-hidden="true"/>
      {marked?'Flagged · tap to undo':'Flag for review at the end'}
    </button>
  }
  const review=items.length>0 && <section className={s.review}>
    <h2>Flagged questions ({items.length})</h2>
    <p>Send feedback before you leave or start again. Flags alone aren’t submitted.</p>
    {items.map(item=><Report key={item.requestId} item={item}/>)}
  </section>
  function history(questions:Item[]){
    if(!betaMode || !questions.length)return null
    return <details className={s.item}>
      <summary>Report a question from this sprint</summary>
      {questions.map((q,i)=><div key={itemKey(q)}>
        <p>{i+1}. {q.prompt}</p>
        {!items.some(it=>itemKey(it)===itemKey(q))?
          <button type="button" onClick={()=>{
            const id=requestId()
            setItems(old=>toggle(old,q,id))
          }}>Add to flagged questions</button>:<strong>Flagged below</strong>}
      </div>)}
    </details>
  }
  return {flag,review,history,clear:()=>setItems([])}
}

function Report({item}:{item:Flagged}){
  const [issue,setIssue]=useState('')
  const [note,setNote]=useState('')
  const [state,setState]=useState<'idle'|'saving'|'sent'|'failed'>('idle')
  const lock=useRef(false)
  async function send(){
    if(!issue||lock.current)return
    lock.current=true
    setState('saving')
    try{
      const {error}=await supabase.rpc(item.mode==='marginal'?'submit_marginal_report':'submit_fluency_report',{p_item:item,p_issue:issue,p_note:note})
      if(error)throw error
      setState('sent')
    }catch{
      lock.current=false
      setState('failed')
    }
  }
  if(state==='sent')return <div className={s.sent} role="status">✓ Feedback sent. Thank you.</div>
  return <details className={s.item}>
    <summary>{item.prompt}</summary>
    {item.example&&<p>{item.example}</p>}
    {!!item.choices.length&&<p>{item.choices.join(' · ')}</p>}
    <form onSubmit={e=>{e.preventDefault();void send()}}>
      <fieldset disabled={state==='saving'}>
        <legend>What’s the issue?</legend>
        {Object.entries(issues).map(([value,label])=><label key={value}>
          <input type="radio" required name="issue" checked={issue===value} onChange={()=>setIssue(value)}/>{label}
        </label>)}
        <label>Comments (optional)
          <textarea value={note} maxLength={1000} rows={3} onChange={e=>setNote(e.target.value)}
            placeholder="Please leave out names and personal details."/>
        </label>
        <button type="submit" disabled={!issue}>{state==='saving'?'Sending…':'Send feedback'}</button>
      </fieldset>
      {state==='failed'&&<p role="alert">Couldn’t confirm delivery. Check your connection and try again.</p>}
    </form>
  </details>
}
