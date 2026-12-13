'use client'

import Image from 'next/image'
import { useEffect, useState, type ReactNode } from 'react'
import s from './page.module.css'

const tabs = [
  ['Fluency','record','packs'],
  ['Bitesize','reader','bitesize'],
  ['Battles','keys','battles'],
] as const

export default function GuideTabs({children}:{children:ReactNode[]}) {
  const [active,setActive] = useState(0)
  useEffect(()=>{
    function sync(){
      const hash=window.location.hash
      const index=tabs.findIndex(([, ,id])=>hash==='#'+id)
      setActive(Math.max(0,index))
      if(index<0 && hash) requestAnimationFrame(()=>document.getElementById(hash.slice(1))?.scrollIntoView())
    }
    sync()
    window.addEventListener('hashchange',sync)
    window.addEventListener('popstate',sync)
    return ()=>{
      window.removeEventListener('hashchange',sync)
      window.removeEventListener('popstate',sync)
    }
  },[])
  function choose(i:number){
    setActive(i)
    const hash='#'+tabs[i][2]
    if(window.location.hash!==hash) window.history.replaceState(null,'',hash)
    document.getElementById('tab-'+tabs[i][2])?.focus({preventScroll:true})
  }
  return <>
    <div role="tablist" aria-label="How to use each activity" className={s.tabs}>
      {tabs.map(([label,image,id],i)=><button key={id} id={'tab-'+id} type="button" role="tab"
        aria-selected={active===i} aria-controls={'guide-'+id} tabIndex={active===i?0:-1}
        onClick={()=>choose(i)} onKeyDown={event=>{
          const next=event.key==='ArrowRight'?(i+1)%3:event.key==='ArrowLeft'?(i+2)%3:
            event.key==='Home'?0:event.key==='End'?2:-1
          if(next!==-1){event.preventDefault();choose(next)}
        }}>
        <Image src={'/bl-home/'+image+'.webp'} width={144} height={96} alt="" unoptimized />
        {label}
      </button>)}
    </div>
    {tabs.map(([label,,id],i)=><div className={s.panel} key={label} id={'guide-'+id} role="tabpanel"
      aria-labelledby={'tab-'+id} hidden={active!==i} tabIndex={0}>{children[i]}</div>)}
  </>
}
