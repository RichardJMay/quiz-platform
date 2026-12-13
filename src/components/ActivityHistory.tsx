'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import './activity-history.css'

type Score = {id:string; completed_at:string; correct_answers:number; total:number; rate?:number}

export default function ActivityHistory({quizId,concept=false}:{quizId:string;concept?:boolean}) {
  const {user}=useAuth()
  const [open,setOpen]=useState(false)
  const [history,setHistory]=useState<{key:string;rows:Score[] | null} | null>(null)
  const owner=user?.id
  const key=[owner,quizId,concept].join('/')
  useEffect(()=>{
    if(!open || !owner) return
    let active=true
    setHistory(null)
    async function load() {
      if(concept) {
        const {data,error}=await supabase.from('concept_practice_sessions')
          .select('id,completed_at,correct_answers,item_ids').eq('user_id',owner).eq('quiz_id',quizId)
          .eq('status','completed').order('completed_at',{ascending:false}).order('id').limit(20)
        if(error) throw error
        return (data ?? []).map(row=>({...row,total:row.item_ids.length}))
      }
      const {data,error}=await supabase.from('context_practice_attempts')
        .select('id,completed_at,correct_answers,total_questions,fluency_rate').eq('user_id',owner).eq('quiz_id',quizId)
        .order('completed_at',{ascending:false}).order('id').limit(20)
      if(error) throw error
      return (data ?? []).map(row=>({...row,total:row.total_questions,rate:Number(row.fluency_rate)}))
    }
    void load().then(rows=>{if(active)setHistory({key,rows})}).catch(()=>{if(active)setHistory({key,rows:null})})
    return ()=>{active=false}
  },[open,owner,quizId,concept,key])
  if(!owner) return null
  const rows=history?.key===key ? history.rows : undefined
  return <details className="activity-history" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>Recent practice</summary>
    {open && (rows===undefined ? <div role="status">Loading…</div> :
      rows===null ? <div role="alert">Couldn’t load your record. Close and reopen to try again.</div> :
      !rows.length ? <div>Your first completed set will appear here.</div> :
      rows.map(row=><div key={row.id}>
        <time dateTime={row.completed_at}>{new Date(row.completed_at).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})}</time>
        <strong>{row.correct_answers}/{row.total} correct{row.total>0 && ' · '+Math.round(100*row.correct_answers/row.total)+'%'}</strong>
        {row.rate!==undefined && <span>{row.rate.toFixed(1)} correct/min</span>}
      </div>))}
  </details>
}
