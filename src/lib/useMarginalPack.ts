'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import { marginalDifferencesEnabled } from '@/lib/fluency-availability'

type Pack = { pack_id:string; pack_title:string; question_count:number }
type Result = { owner:string; packs:Pack[]; failed:boolean }
let pending: { owner:string; promise:Promise<Result> } | undefined

// All visible roadmap cards share the same request. No question content is fetched here.
function available(owner:string) {
  if (pending?.owner === owner) return pending.promise
  const promise = (async ():Promise<Result> => {
    try {
      const {data,error} = await supabase.rpc('bl_marginal_packs_v1')
      if (error || !Array.isArray(data)) throw Error()
      return {owner, packs:data as Pack[], failed:false}
    } catch {
      return {owner, packs:[], failed:true}
    }
  })()
  pending = {owner,promise}
  void promise.finally(() => { if (pending?.promise === promise) pending = undefined })
  return promise
}

export function useMarginalPack(id:string) {
  const { user } = useAuth()
  const owner = user?.id
  const [result,setResult] = useState<Result>()
  useEffect(() => {
    if (!owner || !marginalDifferencesEnabled) { setResult(undefined); return }
    let active = true
    void available(owner).then(v => { if (active) setResult(v) })
    return () => { active = false }
  },[owner,id])
  const current = owner && result?.owner === owner ? result : undefined
  return {
    pack: marginalDifferencesEnabled ? current?.packs.find(p => p.pack_id === id) : undefined,
    loading: Boolean(owner && marginalDifferencesEnabled && !current),
    failed: Boolean(current?.failed)
  }
}
