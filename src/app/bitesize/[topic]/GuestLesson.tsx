'use client'

import {useEffect,useRef,useState} from 'react'
import type {BitesizeModule} from '../../../lib/bitesize'
import {checkpoint} from '../../../lib/bitesize-checkpoint'
import {guestKey,guestState,updateGuest} from '../../../lib/bitesize-guest'
import { markLessonOpened } from '../../../lib/bitesize-entry'
import s from './lesson.module.css'

export default function GuestLesson({topic}:{topic:BitesizeModule}) {
  const frame=useRef<HTMLIFrameElement>(null)
  const [html,setHtml]=useState('')
  const [failed,setFailed]=useState(false)
  const [status,setStatus]=useState('Guest')
  useEffect(()=>{
    const controller=new AbortController()
    const key=guestKey(topic)
    let state=guestState(topic,null)
    function read(){
      try { return guestState(topic,localStorage.getItem(key)) }
      catch { setStatus('This session only'); return state }
    }
    function receive(message:MessageEvent){
      if(!frame.current || message.source!==frame.current.contentWindow || message.origin!=='null')return
      const event=checkpoint(message.data,topic)
      if(!event)return
      const stored=read()
      state=updateGuest(topic,{...state,completed:[...stored.completed,...state.completed]},event)
      try {
        localStorage.setItem(key,JSON.stringify({completed:state.completed,resume:state.resume}))
        setStatus('Saved in this browser')
      } catch { setStatus('This session only') }
    }
    window.addEventListener('message',receive)
    async function open(){
      const response=await fetch('/bitesize/'+topic.id+'/content',{
        credentials:'omit',redirect:'error',signal:controller.signal
      })
      if(!response.ok)throw Error()
      const {html}=await response.json()
      const marker='/*ACCOUNT_LEVELS*/null'
      if(typeof html!=='string'||!html.includes(marker))throw Error()
      if(controller.signal.aborted)return
      state=read()
      const data=JSON.stringify(state).replace(/</g,'\\u003c')
      setHtml(html.replace(marker,()=>data))
    }
    open().catch(()=>{if(!controller.signal.aborted)setFailed(true)})
    return ()=>{
      controller.abort()
      window.removeEventListener('message',receive)
    }
  },[topic])
  return <main className={s.lesson}>
    <div className={s.bar}><a href="/bitesize">← Bitesize</a><span role="status">{status}</span></div>
    {failed?<div className={s.message}><p role="alert">We couldn’t open this lesson.</p>
      <button onClick={()=>location.reload()}>Try again</button><a href="/bitesize">All modules</a></div>
      :html?<iframe ref={frame} title={topic.name} sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
        onLoad={()=>markLessonOpened(topic.id)} referrerPolicy="no-referrer" srcDoc={html}/>:<p role="status">Opening {topic.name}…</p>}
  </main>
}
