'use client'

import {useEffect,useState} from 'react'
import {useAuth} from '../contexts/AuthContext'
import {supabase} from '../lib/supabase'

// Only controls the UI. Server routes and database policies check the grant.
export function useProductAccess(enabled=true){
  const {user,loading}=useAuth()
  const owner=enabled ? user?.id : undefined
  const [attempt,retry]=useState(0)
  const [decision,setDecision]=useState<{owner:string;attempt:number;allowed:boolean|null}|null>(null)
  useEffect(()=>{
    if(loading || !owner){
      setDecision(null)
      return
    }
    let current=true
    async function check(id:string){
      try{
        const {data,error}=await supabase.rpc('bl_has_product_access')
        if(current)setDecision({owner:id,attempt,allowed:error || typeof data!=='boolean'?null:data})
      }catch{
        if(current)setDecision({owner:id,attempt,allowed:null})
      }
    }
    void check(owner)
    return ()=>{current=false}
  },[owner,loading,attempt])

  const status = loading ? 'checking' : !owner ? 'guest'
    : !decision || decision.owner!==owner || decision.attempt!==attempt ? 'checking'
    : decision.allowed===true ? 'member' : decision.allowed===false ? 'preview' : 'error'
  return {status, retry:()=>retry(n=>n+1)}
}
