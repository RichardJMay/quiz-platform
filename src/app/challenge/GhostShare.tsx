import {useState} from 'react'
import type {BotStep} from '../../lib/battle'
import {ghostLink} from './ghost'
import s from './weekly.module.css'

export default function GhostShare({week,steps}:{week:string;steps:BotStep[]}){
  const [message,setMessage]=useState('')
  const [manual,setManual]=useState('')
  async function share(){
    const url=ghostLink(location.origin,week,steps)
    setMessage('')
    setManual('')
    if(navigator.share){
      try{await navigator.share({url});return}
      catch(error){
        if((error as Error).name==='AbortError')return
        setManual(url)
        return
      }
    }
    try{await navigator.clipboard.writeText(url);setMessage('Ghost link copied.')}
    catch{setManual(url)}
  }
  return <div className={s.ghostShare}>
    <button type="button" onClick={share}>Share Ghost Run<span className={s.runIcon} aria-hidden="true"/></button>
    <small>Challenge a friend to beat your ghost!</small>
    {manual&&<input aria-label="Copy your ghost link" readOnly value={manual} onFocus={e=>e.target.select()}/>}
    <span role="status">{message}</span>
  </div>
}
