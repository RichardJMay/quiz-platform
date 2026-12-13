'use client'

import { useEffect, useState, type ReactNode } from 'react'
import s from './page.module.css'

export default function ClearChoice({children}:{children:ReactNode}){
  const [phase,setPhase]=useState<'ready'|'hit'|'gone'>('ready')
  useEffect(()=>{
    if(phase!=='hit')return
    const timer=setTimeout(()=>setPhase('gone'),1050)
    return ()=>clearTimeout(timer)
  },[phase])
  return <div className={s.demo}>
    <div className={s.frame}>
      {children}
      <div className={s.slot} data-state={phase}>
        <button type="button" disabled={phase!=='ready'} onClick={()=>setPhase('hit')}
          aria-label="Select Fixed ratio" aria-hidden={phase==='gone'}>
          {phase==='ready'?'Fixed ratio':'Fixed ratio ✓'}
        </button>
      </div>
    </div>
    <div className={s.replay}>
      <button type="button" aria-disabled={phase==='hit'} onClick={()=>{
        if(phase!=='hit')setPhase(phase==='gone'?'ready':'hit')
      }}>{phase==='gone'?'Reset example ↺':phase==='hit'?'Correct ✓':'Select Fixed ratio →'}</button>
      <p role="status">{phase==='gone'?'Six choices remain. The next question has one fewer term to scan.':phase==='hit'?'Correct. Fixed ratio turns green.':'Seven choices remain. Try the highlighted answer in this snapshot.'}</p>
    </div>
  </div>
}
