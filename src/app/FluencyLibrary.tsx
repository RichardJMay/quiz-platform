'use client'

import { betaMode, inviteLabel } from '../lib/beta'
import LoadingMark from '@/components/LoadingMark'
import Image from 'next/image'
import ProgressLink from './ProgressLink'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import PackPath from './PackPath'
import { getPackGuide } from '@/lib/quiz-pathway'
import { OPTIONS_FLUENCY_AIM } from '@/lib/daily-progress'
import { catalogue, evidence, type Catalogue, type Pack, type Evidence } from './fluency-records'
import './fluency-library.css'

type Props = {
  areaId?: string; userId?: string; authLoading: boolean; register: () => void
  recent: {id:string; title:string; context?:boolean} | null; recentLoading: boolean
}
type HistoryData = Awaited<ReturnType<typeof evidence>>
type Snapshot = { library: Catalogue; history?: HistoryData; owner?: string; failed?: boolean }

function Meter({value, total}: {value:number; total:number}) {
  return <span className="fl-track" aria-hidden="true"><span style={{width: total ? (100 * value / total) + '%' : '0%'}} /></span>
}
function summary(packs: Pack[], history?: HistoryData) {
  const records = packs.map(p => history?.byPack.get(p.id))
  return {
    mastered: records.filter(r => r && r.days >= 2).length,
    started: records.filter(r => r?.started).length,
    ready: records.reduce((n,r) => n + (r?.ready ?? 0),0),
    terms: records.reduce((n,r) => n + (r?.total ?? 0),0),
  }
}
const quiz = (id:string) => '/quiz?id=' + encodeURIComponent(id)
const number = (i:number) => String(i + 1).padStart(2,'0')
const title = (p:Pack) => p.title.replace(/^Principles:\s*/i,'')
function status(r: Evidence) {
  if (r.days >= 2) return 'Mastered'
  if (r.days) return 'Aim met on one day'
  if (r.typed) return 'Typing available'
  return r.started ? 'In progress' : 'Not started'
}

function PackRow({pack, index, record}: {
  pack: Pack; index: number; record?: Evidence
}) {
  const guide = getPackGuide(pack.title)
  const description = guide?.theme || pack.description
  return <a className="fl-row" href={'#pack-'+pack.id}>
      <span className="fl-index">{number(index)}</span>
      <span className="fl-name">{title(pack)}{description && <small>{description}</small>}</span>
      {record && <span className="fl-count">
        <strong>{status(record)}</strong>
        {record.total > 0 && <><Meter value={record.ready} total={record.total}/>{record.ready} of {record.total} terms ready</>}
      </span>}
      <ArrowRight size={19} aria-hidden="true" />
    </a>
}

export default function FluencyLibrary({areaId,userId,authLoading,register,recent,recentLoading}:Props) {
  const [snapshot,setSnapshot] = useState<Snapshot | null>(null)
  const [failed,setFailed] = useState(false)
  const [packId,setPackId] = useState('')
  useEffect(() => {
    if (!areaId) return
    function syncPath() {
      const id = window.location.hash.match(/^#pack-([a-z0-9-]+)$/i)?.[1] ?? ''
      setPackId(id)
      if (id) window.scrollTo(0,0)
    }
    syncPath()
    window.addEventListener('hashchange',syncPath)
    return () => window.removeEventListener('hashchange',syncPath)
  },[areaId])
  const [retry,setRetry] = useState(0)
  useEffect(() => {
    if (authLoading) return
    let active = true
    setFailed(false)
    setSnapshot(null)
    async function load() {
      const library = await catalogue(areaId)
      if (!active) return
      setSnapshot({library})
      if (!userId) return
      try {
        const history = await evidence(userId,library)
        if (active) setSnapshot({library,history,owner:userId})
      } catch {
        if (active) setSnapshot({library,failed:true,owner:userId})
      }
    }
    void load().catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  },[areaId,userId,authLoading,retry])

  const back = areaId ? <Link className="fl-back" href="/#modules">← Fluency</Link> : <a className="fl-back" href="#top">← Home</a>
  const retryButton = <button onClick={() => setRetry(n => n+1)}><u>Try again</u></button>
  if (failed || !snapshot || authLoading) return <main className="fl" id="modules">{back}
    {failed ? <p role="alert">Couldn’t load practice packs. {retryButton}</p> : <LoadingMark inline label="Loading fluency…"/>}</main>
  const {area, areas, packs, typed} = snapshot.library
  const history = userId && snapshot.owner === userId ? snapshot.history : undefined
  const stats = summary(packs,history)
  const resume = recent && (packs.some(p => p.id === recent.id) || typed.has(recent.id)) ? recent : null
  const error = (snapshot.owner === userId && snapshot.failed) || history?.accessFailed || history?.readinessFailed
  const selected = packs.find(p => p.id === packId)
  if (selected && area) {
    const record = history?.byPack.get(selected.id)
    return <main className="fl" id="modules">
      <div className="fl-rail"><a href="#packs">← All packs</a>{userId && <ProgressLink />}</div>
      {error && <p role="alert">Some progress or activities couldn’t be loaded. {retryButton}</p>}
      {userId && !record ? (!error && <LoadingMark inline label="Checking your progress…"/>) :
        <PackPath pack={selected} name={title(selected)} area={area.name} record={record} register={register}/>}
    </main>
  }
  return <main className="fl" id="modules">
    <div className="fl-rail">{back}{userId && <ProgressLink />}</div>
    <div className="fl-spread">
      <aside>
        <span className="fl-label">{areaId ? 'Fluency' : 'Term library'}</span>
        <h1 className={areaId ? undefined : 'bl-section-title'}>{areaId ? area?.name || 'Area unavailable' : 'Fluency'}</h1>
        {!areaId && <Image className="fl-plate" src="/bl-home/record.webp" width={720} height={480} unoptimized alt="" />}
        {resume ? <Link className="fl-resume" href={quiz(resume.id)+(resume.context ? '&stage=context' : '')}>
          Continue practice →<span>{resume.title}</span></Link> : recentLoading && <small>Finding recent practice…</small>}
        {history && packs.length > 0 && <div className="fl-overview">
          <strong>{stats.mastered} of {packs.length} packs mastered</strong>
          <Meter value={stats.mastered} total={packs.length}/>
          <small>{stats.terms ? stats.ready+' of '+stats.terms+' terms ready' : stats.started+' packs started'}</small>
          <details><summary>How is progress measured?</summary>
            <p>A term is ready when you’ve answered it correctly without help in two completed sessions. A later error can put it back into practice.</p>
            <p>Choose at least {OPTIONS_FLUENCY_AIM} correct terms per minute without errors or help. Meet this aim once to open available extra practice and on two different days to master the pack. Typing is optional.</p>
          </details>
        </div>}
        {error ? <p role="alert">Some progress or activities couldn’t be loaded. {retryButton}</p> :
         userId && !history && <LoadingMark inline label="Checking your progress…"/>}
        {!userId && <p><button onClick={register}><u>{inviteLabel}</u></button>{betaMode ? '' : ' to save your progress.'}</p>}
      </aside>
      <section aria-label={areaId ? 'Practice packs' : 'Fluency areas'}>
        <h2>{areaId ? 'Choose a pack' : 'Choose an area'}</h2>
        {!packs.length && <p>No packs are available here yet.</p>}
        {areaId ? packs.map((pack,index) => <PackRow key={pack.id} pack={pack} index={index}
          record={history?.byPack.get(pack.id)}/>) :
          areas.map((item,i) => {
            const list = packs.filter(p => p.category_id === item.id)
            if (!list.length) return null
            const totals = summary(list,history)
            const code = item.name.match(/^([A-I])[.\s:–-]+/i)
            return <Link className="fl-row" key={item.id} href={'/category?id='+encodeURIComponent(item.id)+'&name='+encodeURIComponent(item.name)}>
              <span className="fl-index">{code?.[1] || number(i)}</span>
              <span className="fl-name">{item.name.slice(code?.[0].length ?? 0)}
                {history && totals.started > 0 && <small>{totals.terms ? totals.ready+' of '+totals.terms+' terms ready' : totals.started+' started'}</small>}
              </span>
              <span className="fl-count">{history && totals.started > 0 ? <>
                {totals.mastered} of {list.length} mastered<Meter value={totals.mastered} total={list.length}/>
              </> : list.length + (list.length === 1 ? ' pack' : ' packs')}</span>
              <ArrowRight size={19} aria-hidden="true" />
            </Link>
          })}
      </section>
    </div>
  </main>
}
