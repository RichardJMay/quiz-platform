'use client'

import {useState} from 'react'
import Waitlist from './auth/Waitlist'

// Paid features have their own invitation flow, independent of free registration.
export default function ProductInvite({className}:{className:string}){
  const [open,setOpen]=useState(false)
  return <>
    <button type="button" className={className} aria-haspopup="dialog" onClick={()=>setOpen(true)}>
      Join the beta waitlist
    </button>
    {open && <Waitlist onClose={()=>setOpen(false)}/>}
  </>
}

export function BetaNote(){
  return <p><strong>Currently in beta testing</strong><br/>Explore what’s included and join the waitlist for early access.</p>
}
