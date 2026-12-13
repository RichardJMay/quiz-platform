'use client'

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import { bitesizeModule, bitesizeRecord } from '../../lib/bitesize'
import s from './page.module.css'

type PackProps = {
  id:string
  name:string
  href:string
  available:boolean
  tracksLevels:boolean
}

export default function Pack({id,name,href,available,tracksLevels}:PackProps) {
  const notice=useRef<HTMLDialogElement>(null)
  const {user,loading}=useAuth()
  const owner=tracksLevels && !loading ? user?.id : undefined
  const [badge,setBadge]=useState<{owner:string; id:string; label:string}|null>(null)
  const [record,setRecord]=useState<{
    owner:string; id:string; result:{completed:number; total:number}|null
  }|null>(null)
  useEffect(()=>{
    if(!owner) {
      setBadge(null)
      setRecord(null)
      return
    }
    const topic=bitesizeModule(id)
    if(!topic)return
    let sequence=0
    const refreshBadge=async (request:number)=>{
      if(!topic.integrated)return
      try {
        const {data:{session}}=await supabase.auth.getSession()
        if(request!==sequence || !session || session.user.id!==owner)return
        const response=await fetch('/bitesize/'+topic.id+'/launch',{
          method:'POST',cache:'no-store',redirect:'error',
          headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},
          body:JSON.stringify({kind:'summary'})
        })
        if(!response.ok)return
        const summary=await response.json()
        if(request!==sequence || summary.owner!==owner)return
        const label=summary.mastered===true?'Mastery check passed':summary.earlierPass===true?'Earlier check passed':''
        setBadge({owner,id,label})
      } catch { /* A failed badge refresh must never hide saved levels. */ }
    }
    const refresh=async ()=>{
      const request=++sequence
      void refreshBadge(request)
      try {
        const levels=await supabase.from('bitesize_levels').select('user_id,module_id,level_id,rule_version')
          .eq('user_id',owner).eq('module_id',id)
        if(levels.error || !levels.data)throw new Error()
        if(request!==sequence)return
        const {completed,total}=bitesizeRecord(topic,owner,{levels:levels.data,attempts:[]})
        setRecord({owner,id,result:{completed:completed.length,total}})
      } catch {
        if(request===sequence)setRecord({owner,id,result:null})
      }
    }
    let timer:number|undefined
    const schedule=()=>{
      window.clearTimeout(timer)
      timer=window.setTimeout(refresh,100)
    }
    const visible=()=>{if(!document.hidden)schedule()}
    const saved=(event:StorageEvent)=>{if(event.key==='bl:levels:'+id)schedule()}
    void refresh()
    window.addEventListener('storage',saved)
    window.addEventListener('focus',schedule)
    window.addEventListener('online',schedule)
    window.addEventListener('pageshow',schedule)
    document.addEventListener('visibilitychange',visible)
    return ()=>{
      ++sequence
      window.clearTimeout(timer)
      window.removeEventListener('storage',saved)
      window.removeEventListener('focus',schedule)
      window.removeEventListener('online',schedule)
      window.removeEventListener('pageshow',schedule)
      document.removeEventListener('visibilitychange',visible)
    }
  },[owner,id])

  const key='bl:opened:'+ (user?.id ?? 'guest') + ':' + id
  const [visit,setVisit]=useState<{key:string; opened:boolean}|null>(null)
  useEffect(()=>{
    if(loading || tracksLevels)return
    function refresh(){
      try { setVisit({key,opened:localStorage.getItem(key)==='1'}) }
      catch { setVisit(null) }
    }
    refresh()
    window.addEventListener('storage',refresh)
    return ()=>window.removeEventListener('storage',refresh)
  },[key,loading,tracksLevels])

  function remember(){
    if(loading || tracksLevels)return
    try { localStorage.setItem(key,'1') } catch { /* Session only. */ }
    setVisit({key,opened:true})
  }

  const opened=!loading && visit?.key===key ? visit.opened : null
  // Only module results can fill the bar. Opening a link is not a completed level.
  const current=record && record.owner===owner && record.id===id ? record : null
  const result=current?.result
  const status=result ? result.completed+' of '+result.total+' levels complete'
    : tracksLevels ? loading ? 'Loading…' : !owner ? 'Log in to see progress'
      : current ? 'Progress unavailable' : 'Loading progress…'
    : opened===null?'Progress in module':opened?'Opened':'Not opened'
  const credit=badge && badge.owner===owner && badge.id===id ? badge.label : ''
  if (!available) return <>
    <button type="button" className={s.pack+' '+s.soon} onClick={()=>notice.current?.showModal()}
      aria-haspopup="dialog" aria-label={name+'. Coming soon'}>
      <Image src={'/bl-bitesize/'+id+'.webp'} width={840} height={560} className={s.art} alt="" unoptimized/>
      <span className={s.soonName}>{name}</span>
      <span className={s.progress}>Coming soon</span>
    </button>
    <dialog ref={notice} aria-label={name+' · Coming soon'} onClick={event=>{
      if(event.target===event.currentTarget)notice.current?.close()
    }}>
      <h2>{name}</h2>
      <p>Coming soon</p>
      <button type="button" className="launch" onClick={()=>notice.current?.close()}>Back to modules</button>
    </dialog>
  </>
  return <a className={s.pack} href={href} target="_blank" rel="noopener noreferrer"
    onClick={remember} onAuxClick={event=>{if(event.button===1)remember()}}
    aria-label={name+'. '+status+(credit?'. '+credit:'')+'. Opens in a new tab.'}>
    <Image src={'/bl-bitesize/'+id+'.webp'} width={840} height={560} className={s.art} alt="" unoptimized/>
    <h2>{name}</h2>
    <div className={s.progress} data-levels={tracksLevels}>
      <span aria-live="polite">{status}{credit && <strong className={s.credit}>✓ {credit}</strong>}</span>
      {result ? <progress value={result.completed} max={result.total} aria-label={name+' levels complete'}/>
        : <span className={s.track} data-opened={opened===true} aria-hidden="true"/>}
    </div>
  </a>
}
