'use client'

import {useEffect,useRef,useState,type ReactNode} from 'react'
import {createPortal} from 'react-dom'
import {Outfit} from 'next/font/google'
import s from './waitlist.module.css'

const outfit=Outfit({subsets:['latin']})

export function AccountDialog({onClose,heading,children}:{
  onClose:()=>void
  heading:string
  children:ReactNode
}){
  const dialog=useRef<HTMLDialogElement>(null)
  const [ready,setReady]=useState(false)
  useEffect(()=>setReady(true),[])
  useEffect(()=>{
    const element=dialog.current
    if(!element)return
    element.showModal()
    return ()=>element.close()
  },[ready])

  if(!ready)return null
  return createPortal(<dialog className={s.window+' '+outfit.className} ref={dialog}
    aria-labelledby={heading} onCancel={e=>{e.preventDefault();onClose()}}>
    <button type="button" className={s.close} aria-label="Close dialog" onClick={onClose}>×</button>
    <div className={s.logo} role="img" aria-label="BehaviorLingo">behavior<svg viewBox="0 0 100 100" aria-hidden="true"><path fill="#f7bf00" d="M36 0H64V36H100V64H64V100H36V64H0V36H36Z"/></svg>lingo</div>
    {children}
  </dialog>,document.body)
}
