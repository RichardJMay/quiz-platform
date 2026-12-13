'use client'

import Image from 'next/image'
import { useEffect, useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import s from './page.module.css'

type PackProps = {
  id:string
  name:string
  href:string
  available:boolean
  progress?:{completed:number; total:number}
}

export default function Pack({id,name,href,available,progress}:PackProps) {
  const {user,loading}=useAuth()
  const key='bl:opened:'+ (user?.id ?? 'guest') + ':' + id
  const [visit,setVisit]=useState<{key:string; opened:boolean}|null>(null)
  useEffect(()=>{
    if(loading)return
    function refresh(){
      try { setVisit({key,opened:localStorage.getItem(key)==='1'}) }
      catch { setVisit(null) }
    }
    refresh()
    window.addEventListener('storage',refresh)
    return ()=>window.removeEventListener('storage',refresh)
  },[key,loading])

  function remember(){
    if(loading)return
    try { localStorage.setItem(key,'1') } catch { /* Session only. */ }
    setVisit({key,opened:true})
  }

  const opened=!loading && visit?.key===key ? visit.opened : null
  // Only module results can fill the bar. Opening a link is not a completed level.
  const result=progress && progress.total>0 && progress.completed>=0 && progress.completed<=progress.total ? progress : null
  const status=result ? result.completed+' of '+result.total+' levels complete'
    : opened===null?'Progress in module':opened?'Opened':'Not opened'
  if (!available) return <article className={s.pack}>
    <Image src={'/bl-bitesize/'+id+'.webp'} width={840} height={560} className={s.art} alt="" unoptimized/>
    <h2>{name}</h2>
    <div className={s.progress}>Coming soon</div>
  </article>
  return <a className={s.pack} href={href} target="_blank" rel="noopener noreferrer"
    onClick={remember} onAuxClick={event=>{if(event.button===1)remember()}}
    aria-label={name+'. '+status+'. Opens in a new tab.'}>
    <Image src={'/bl-bitesize/'+id+'.webp'} width={840} height={560} className={s.art} alt="" unoptimized/>
    <h2>{name}</h2>
    <div className={s.progress}>
      <span>{status}</span>
      {result ? <progress value={result.completed} max={result.total} aria-label={name+' levels complete'}/>
        : <span className={s.track} data-opened={opened===true} aria-hidden="true"/>}
    </div>
  </a>
}
