'use client'

import Link from 'next/link'
import {useEffect,useState} from 'react'
import {useAuth} from '@/contexts/AuthContext'
import {supabase} from '@/lib/supabase'
import {issues,modes} from '@/lib/fluency-feedback'
import s from '@/components/fluency-feedback.module.css'

const fields='id,created_at,pack_id,pack,question_id,term_id,mode,prompt,choices,example,answer,issue,note,status'
const states={new:'New',reviewed:'Reviewed',resolved:'Resolved'}
type Row={id:string;created_at:string;pack_id:string;pack:string;question_id:string;term_id:string
  mode:keyof typeof modes;prompt:string;choices:string[];example:string|null;answer:string
  issue:keyof typeof issues;note:string;status:keyof typeof states}
const size=20

export default function FeedbackPage(){
  const {user,loading}=useAuth()
  return <main className={s.inbox}>
    <Link href="/">← Home</Link>
    <h1>Fluency feedback</h1>
    {loading?<p>Checking access…</p>:user?<Inbox key={user.id} uid={user.id}/>:<Link href="/">Sign in on the home page →</Link>}
  </main>
}

function Inbox({uid}:{uid:string}){
  const [rows,setRows]=useState<Row[]>([])
  const [status,setStatus]=useState('new')
  const [issue,setIssue]=useState('')
  const [page,setPage]=useState(0)
  const [total,setTotal]=useState(0)
  const [reload,setReload]=useState(0)
  const [saving,setSaving]=useState(false)
  const [message,setMessage]=useState('')
  const [loading,setLoading]=useState(true)
  useEffect(()=>{
    let live=true
    setLoading(true);setMessage('');setRows([])
    async function load(){
      const access=await supabase.from('fluency_reviewers').select('user_id').eq('user_id',uid).maybeSingle()
      if(access.error)throw access.error
      if(!live)return
      if(!access.data){setMessage('This account does not have reviewer access.');return}
      let query=supabase.from('fluency_reports').select(fields,{count:'exact'})
      if(status)query=query.eq('status',status)
      if(issue)query=query.eq('issue',issue)
      const {data,count,error}=await query.order('created_at',{ascending:false}).order('id').range(page*size,(page+1)*size-1)
      if(error)throw error
      if(live){setRows((data||[]) as Row[]);setTotal(count||0)}
    }
    void load().catch(()=>{if(live)setMessage('Couldn’t load reports. Check the database setup and refresh.')})
      .finally(()=>{if(live)setLoading(false)})
    return ()=>{live=false}
  },[uid,status,issue,page,reload])

  async function update(row:Row,next:string){
    setSaving(true);setMessage('')
    try{
      const {error,data}=await supabase.from('fluency_reports').update({status:next})
        .eq('id',row.id).eq('status',row.status).select('id').single()
      if(error||!data)throw Error()
      if(page&&rows.length===1&&status)setPage(page-1)
      else setReload(x=>x+1)
    }catch{setMessage('Change not confirmed. Refresh to check whether another reviewer has already updated this report.')}
    finally{setSaving(false)}
  }
  return <>
    <div className={s.filters}>
      <label>Status<select value={status} disabled={saving} onChange={e=>{setStatus(e.target.value);setPage(0)}}>
        <option value="">All statuses</option>
        {Object.entries(states).map(([k,v])=><option key={k} value={k}>{v}</option>)}
      </select></label>
      <label>Issue<select value={issue} disabled={saving} onChange={e=>{setIssue(e.target.value);setPage(0)}}>
        <option value="">All issues</option>
        {Object.entries(issues).map(([k,v])=><option key={k} value={k}>{v}</option>)}
      </select></label>
      <button disabled={loading||saving} onClick={()=>setReload(x=>x+1)}>Refresh</button>
    </div>
    {message&&<p role="alert">{message}</p>}
    {loading?<p>Loading reports…</p>:!message&&<p role="status">{total} {total===1?'report':'reports'}</p>}
    {rows.map(row=><article className={s.item} key={row.id}>
      <small><mark>{issues[row.issue]}</mark> · {new Date(row.created_at).toLocaleString('en-GB')}</small>
      <h2>{row.pack} · {modes[row.mode]}</h2>
      <p>{row.prompt}</p>
      {row.example&&<p><strong>Support shown</strong> · {row.example}</p>}
      {!!row.choices.length&&<p><strong>Choices</strong> · {row.choices.join(' · ')}</p>}
      <p><strong>Answer key</strong> · {row.answer}</p>
      {row.note&&<p><strong>Tester’s comment</strong> · {row.note}</p>}
      <details><summary>Item IDs</summary>
        <small>Pack · {row.pack_id}</small><small>Question · {row.question_id}</small><small>Term · {row.term_id}</small>
      </details>
      <label>Review status<select disabled={saving||loading} value={row.status} onChange={e=>void update(row,e.target.value)}>
        {Object.entries(states).map(([k,v])=><option key={k} value={k}>{v}</option>)}
      </select></label>
    </article>)}
    {!loading&&<div className={s.filters}>
      {page>0&&<button disabled={saving} onClick={()=>setPage(page-1)}>Previous</button>}
      {(page+1)*size<total&&<button disabled={saving} onClick={()=>setPage(page+1)}>Next</button>}
    </div>}
  </>
}
