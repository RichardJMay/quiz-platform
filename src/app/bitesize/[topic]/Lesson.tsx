'use client'

import { useEffect, useRef, useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import LearningHome from '../../LearningHome'
import { checkpoint, type Checkpoint } from '../../../lib/bitesize-checkpoint'
import {guestKey,guestState,missingLevels} from '../../../lib/bitesize-guest'
import GuestLesson from './GuestLesson'
import { freeLesson, type BitesizeModule } from '../../../lib/bitesize'
import { markLessonOpened } from '../../../lib/bitesize-entry'
import s from './lesson.module.css'

export default function Lesson({topic}:{topic:BitesizeModule}) {
  const { loading, user } = useAuth()
  if (loading) return <Message text="Checking your account…" />
  if (!user && freeLesson(topic)) return <GuestLesson key={topic.id} topic={topic}/>
  if (!user) return <LearningHome>
    <main className={s.guest}>
      <h1>{topic.name}</h1>
      <p>Use Log in above to start this module.</p>
      <a href="/bitesize">← All Bitesize modules</a>
    </main>
  </LearningHome>
  // Reset the entire lesson on account change. Token refresh keeps it mounted.
  return <SessionLesson key={topic.id+':'+user.id} owner={user.id} topic={topic} />
}

function Message({text,retry}:{text:string; retry?:()=>void}) {
  return <main className={s.message}>
    <p role="status">{text}</p>
    {retry && <><button onClick={retry}>Try again</button><a href="/bitesize">← All modules</a></>}
  </main>
}

function SessionLesson({owner,topic}:{owner:string;topic:BitesizeModule}) {
  const frame = useRef<HTMLIFrameElement>(null)
  const retry = useRef<()=>void>(()=>{})
  const [status,setStatus] = useState<'idle'|'saving'|'saved'|'failed'>('idle')
  useEffect(()=>{
    const queue:Checkpoint[] = []
    let busy = false
    let active = true
    function warn(event:BeforeUnloadEvent) {
      if (!queue.length) return
      event.preventDefault()
      event.returnValue = true
    }
    async function flush() {
      if (busy || !active || !queue.length) return
      busy = true
      setStatus('saving')
      try {
        while (active && queue.length) {
          const {data:{session}} = await supabase.auth.getSession()
          if (!active) return
          if (!session || session.user.id!==owner) throw new Error()
          const response = await fetch('/bitesize/'+topic.id+'/launch',{
            method:'POST', cache:'no-store', redirect:'error', keepalive:true,
            signal:AbortSignal.timeout(45000),
            headers:{ Authorization:'Bearer '+session.access_token, 'Content-Type':'application/json' },
            body:JSON.stringify(queue[0])
          })
          if (response.status!==204) throw new Error()
          if (queue[0].kind==='complete') {
            // Notify other tabs after the write commits. No learner data in storage.
            try { localStorage.setItem('bl:levels:'+topic.id,String(Date.now())) }
            catch { /* The shelf also reloads on focus. */ }
          }
          queue.shift()
        }
        if (active) setStatus('saved')
      } catch {
        if (active) setStatus('failed')
      } finally {
        busy = false
      }
    }
    let checking=false
    async function assess(request:{kind:'begin'|'submit';id?:string;answers?:unknown},serial:number) {
      if(checking)return
      checking=true
      const target=frame.current?.contentWindow
      const send=(result:unknown)=>{
        if(active && target && target===frame.current?.contentWindow)
          target.postMessage({type:'check-result',serial,result},'*')
      }
      try {
        const {data:{session}}=await supabase.auth.getSession()
        if(!active || !session || session.user.id!==owner)throw new Error()
        const response=await fetch('/bitesize/'+topic.id+'/launch',{
          method:'POST',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(45000),
          headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},
          body:JSON.stringify(request)
        })
        if(response.status===409)return send({kind:'conflict'})
        if(!response.ok)throw new Error()
        const result=await response.json()
        if(result.kind==='result'){
          try { localStorage.setItem('bl:levels:'+topic.id,String(Date.now())) } catch { /* Refresh on focus. */ }
        }
        send(result)
      } catch {
        send({kind:'error'})
      } finally {
        checking=false
      }
    }
    function receive(message:MessageEvent) {
      if (!frame.current || message.source!==frame.current.contentWindow || message.origin!=='null') return
      const data=message.data
      if(data?.type==='independent-check' && Number.isSafeInteger(data.serial) &&
         (data.kind==='begin'||data.kind==='submit')){
        void assess({kind:data.kind,id:data.id,answers:data.answers},data.serial)
        return
      }
      const event = checkpoint(message.data,topic)
      if (!event) return
      queue.push(event)
      void flush()
    }
    retry.current = flush
    window.addEventListener('message',receive)
    window.addEventListener('online',flush)
    window.addEventListener('beforeunload',warn)
    return ()=>{
      active = false
      window.removeEventListener('message',receive)
      window.removeEventListener('online',flush)
      window.removeEventListener('beforeunload',warn)
    }
  },[owner,topic])

  const [offer,setOffer]=useState<string[]>([])
  const [copying,setCopying]=useState(false)
  const [copyFailed,setCopyFailed]=useState(false)
  async function copyLevels(){
    setCopying(true)
    setCopyFailed(false)
    try {
      for(const level of offer){
        const {data:{session}}=await supabase.auth.getSession()
        if(!session || session.user.id!==owner)throw Error()
        const response=await fetch('/bitesize/'+topic.id+'/launch',{
          method:'POST',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000),
          headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},
          body:JSON.stringify({kind:'complete',level,release:topic.release})
        })
        if(response.status!==204)throw Error()
      }
      try {localStorage.setItem('bl:levels:'+topic.id,String(Date.now()))} catch {}
      setHtml('')
      setOffer([])
      setAttempt(n=>n+1)
    } catch {setCopyFailed(true)}
    finally {setCopying(false)}
  }

  const [html,setHtml] = useState('')
  const [error,setError] = useState('')
  const [attempt,setAttempt] = useState(0)

  useEffect(()=>{
    const controller = new AbortController()
    const { signal } = controller
    async function launch() {
      const {data:{session}} = await supabase.auth.getSession()
      if (signal.aborted) return
      if (!session || session.user.id !== owner) throw new Error()
      const response = await fetch('/bitesize/'+topic.id+'/launch',{
        method:'POST', signal, cache:'no-store', redirect:'error',
        headers:{ Authorization:'Bearer '+session.access_token }
      })
      if (signal.aborted) return
      if (response.status===401) return setError('Please sign in again from the Bitesize page.')
      if (response.status===403) return setError('This account does not have access to this module.')
      if (response.status===501) return setError(process.env.NODE_ENV==='development' ? 'Set the server key in .env.local and restart the development server.' : 'The module is missing its server configuration.')
      if (response.status===503) return setError('Couldn’t load saved levels. Check the server key and connection, then try again.')
      if (!response.ok) throw new Error()
      const lesson = await response.json()
      if (lesson.owner !== owner || typeof lesson.html !== 'string' || !lesson.html) throw new Error()
      if(signal.aborted)return
      if(freeLesson(topic) && Array.isArray(lesson.completed)){
        try {
          const guest=guestState(topic,localStorage.getItem(guestKey(topic)))
          setOffer(missingLevels(guest,lesson.completed))
        } catch { /* Browser storage unavailable. Continue with account records. */ }
      }
      setHtml(lesson.html)
    }
    launch().catch(()=>{
      if (!signal.aborted) setError('We couldn’t open this module. Check your connection and try again.')
    })
    return ()=>controller.abort()
  },[owner,attempt,topic.id])

  if (error) return <Message text={error} retry={()=>{setError('');setAttempt(n=>n+1)}} />
  if(offer.length)return <main className={s.message+' '+s.transfer}>
    <h1>Keep your guest progress?</h1>
    <p>This browser has {offer.length} completed {offer.length===1?'level':'levels'} in {topic.name} missing from your account.</p>
    <p>Only copy them if you completed them. Your mastery results won’t change.</p>
    {copyFailed && <p role="alert">Some levels may have saved. You can safely try again.</p>}
    <button disabled={copying} onClick={copyLevels}>{copying?'Copying…':'Copy to my account'}</button>
    <button disabled={copying} onClick={()=>{if(copyFailed)location.reload();else setOffer([])}}>Continue without copying</button>
  </main>
  if (!html) return <Message text={'Opening '+topic.name+'…'} />
  return <main className={s.lesson}>
    <div className={s.bar}><a href="/bitesize" target="_blank" rel="noopener noreferrer">← Bitesize</a>
      <span role="status">{status==='failed' ? <>Unsaved · <button onClick={()=>retry.current()}>Retry</button></>
        : status==='saving' ? 'Saving…' : status==='saved' ? 'Progress saved' : 'Level saving on'}</span></div>
    <iframe ref={frame} title={topic.name} sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
      onLoad={()=>markLessonOpened(topic.id,owner)} referrerPolicy="no-referrer" srcDoc={html} />
  </main>
}
