'use client'

import Footer from '@/components/layout/Footer'
import LoadingMark from '@/components/LoadingMark'
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useAuth } from '../../contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import type { ProgressAttempt } from './progress-records'
import { recognisesEarlierTimings } from '@/lib/learning-stage'
import type { AdaptiveSessionRecord, AdaptiveTrialRecord, AdaptiveUnlock, TimingTermEvidence } from './adaptive-progress'
import { londonToday, aimDays } from '../../lib/daily-progress'
import SprintRecord from './SprintRecord'
import { AdaptiveTermProgress, type TermRow, type TermState } from './AdaptiveTermProgress'
import { unlockedOptionsPacks } from '@/lib/options-unlock'
import { Outfit } from 'next/font/google'
import './progress-v2.css'

const outfit = Outfit({subsets:['latin']})
const title = (value:string) => value.replace(/^Principles:\s*/i,'').replace(/\s+(?=\d+$)/,'\u00a0')

type ResponseMode = 'options' | 'typed'
type QuizMeta = { id: string; title: string; category_id: string; response_mode: ResponseMode | null }
type PackLink = { typed_quiz_id: string; options_quiz_id: string }

interface QuizAttempt extends ProgressAttempt {
  user_id: string
  student_name: string
}

export default function ProgressPage() {
  const [attempts, setAttempts] = useState<QuizAttempt[]>([])
  const [adaptiveSessions, setAdaptiveSessions] = useState<AdaptiveSessionRecord[]>([])
  const [timingEvidence, setTimingEvidence] = useState<TimingTermEvidence[]>([])
  const [adaptiveTrials, setAdaptiveTrials] = useState<AdaptiveTrialRecord[]>([])
  const [unlocks, setUnlocks] = useState<AdaptiveUnlock[]>([])
  const [allQuizMeta, setAllQuizMeta] = useState<QuizMeta[]>([])
  const [areaNames, setAreaNames] = useState<Record<string, string>>({})
  const [typedLinks, setTypedLinks] = useState<PackLink[]>([])
  const [termRecord, setTermRecord] = useState<{ quizId: string; terms: TermRow[]; states: TermState[] } | null>(null)
  const [typing,setTyping] = useState(false)
  const [selectedQuiz, setSelectedQuiz] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (authLoading) return
    setAttempts([])
    setAdaptiveSessions([])
    setAdaptiveTrials([])
    setTimingEvidence([])
    setUnlocks([])
    setAllQuizMeta([])
    setAreaNames({})
    setTypedLinks([])
    setTermRecord(null)
    setSelectedQuiz('')
    setLoadError(false)
    if (!user) { router.replace('/'); return }

    let cancelled = false
    setLoading(true)
    const loadAttempts = async () => {
      try {
        const loadLegacy = async () => {
          const records: any[] = []
          for (let offset = 0; ; offset += 500) {
            const { data, error } = await supabase.from('quiz_attempts').select(`
            id, user_id, quiz_id, student_name, total_questions, correct_answers,
            accuracy_percentage, fluency_rate, total_time_minutes, completed_at, completed_day_ldn,
            attempt_purpose, session_id, independent, assistance_used, terminal_option_condition,
            learner_local_date, completed, hint_used_any, fewer_options_used,
            quizzes!inner(title, description, response_mode)
          `).eq('user_id', user.id).order('completed_at', { ascending: false })
            .order('id', { ascending: false }).range(offset, offset + 499)
            if (error) throw error
            records.push(...(data || []))
            if (!data || data.length < 500) break
          }
          return records
        }
        const loadPages = async (table: 'adaptive_sessions' | 'adaptive_trials' | 'timing_term_evidence',
          columns: string, orderColumn: string) => {
          const records: any[] = []
          for (let offset = 0; ; offset += 500) {
            let query = supabase.from(table).select(columns).eq('user_id', user.id)
              .order(orderColumn, { ascending: false })
            query = table === 'timing_term_evidence'
              ? query.order('attempt_id', { ascending: false }).order('ordinal', { ascending: false })
              : table === 'adaptive_trials'
                ? query.order('session_id', { ascending: false }).order('ordinal', { ascending: false })
                : query.order('id', { ascending: false })
            const { data, error } = await query.range(offset, offset + 499)
            if (error) throw error
            records.push(...(data || []))
            if (!data || data.length < 500) break
          }
          return records
        }
        const [records, sessions, trials, unlockResult, quizResult, areaResult, linkResult, timingRows] = await Promise.all([
          loadLegacy(),
          loadPages('adaptive_sessions',
            'id, quiz_id, kind, status, completed_at, quizzes!inner(title, description, response_mode)',
            'started_at'),
          loadPages('adaptive_trials',
            'session_id, term_id, trial_type, support_level, is_standard_format, is_correct, answered_at',
            'answered_at'),
          supabase.from('adaptive_pack_progress').select('quiz_id, fluency_unlocked_at').eq('user_id', user.id),
          supabase.from('quizzes').select('id, title, category_id, response_mode')
            .eq('quiz_mode', 'banked').eq('is_listed', true).limit(1000),
          supabase.from('quiz_categories').select('id, name').limit(500),
          supabase.from('adaptive_pack_links').select('typed_quiz_id, options_quiz_id').limit(1000),
          loadPages('timing_term_evidence', 'attempt_id, quiz_id, term_id, ordinal, independent, is_correct, completed_at', 'completed_at'),
        ])
        if (unlockResult.error) throw unlockResult.error
        if (quizResult.error) throw quizResult.error
        if (areaResult.error) throw areaResult.error
        if (linkResult.error) throw linkResult.error
        const typedData = records.map((item: any) => ({
          ...item,
          quizzes: Array.isArray(item.quizzes) ? item.quizzes[0] : item.quizzes,
        })) as QuizAttempt[]
        const sessionData = sessions.map((item: any) => ({
          ...item, quizzes: Array.isArray(item.quizzes) ? item.quizzes[0] : item.quizzes,
        })) as AdaptiveSessionRecord[]
        if (cancelled) return
        setAttempts(typedData)
        setAdaptiveSessions(sessionData)
        setAdaptiveTrials(trials as AdaptiveTrialRecord[])
        setTimingEvidence(timingRows as TimingTermEvidence[])
        setUnlocks((unlockResult.data || []) as AdaptiveUnlock[])
        setAllQuizMeta((quizResult.data || []) as QuizMeta[])
        setAreaNames(Object.fromEntries((areaResult.data || []).map(row => [row.id, row.name])))
        setTypedLinks((linkResult.data || []) as PackLink[])
        setTyping(new URLSearchParams(window.location.search).get('chart')==='typed')
        const requested = new URLSearchParams(window.location.search).get('id')
        const first = requested && (quizResult.data || []).some(row => row.id === requested)
          ? requested : typedData[0]?.quiz_id || sessionData[0]?.quiz_id || ''
        setSelectedQuiz((linkResult.data || []).find(row => row.typed_quiz_id === first)?.options_quiz_id || first)
      } catch (error) {
        console.error('Error loading progress:', error)
        if (!cancelled) setLoadError(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void loadAttempts()
    return () => { cancelled = true }
  }, [router, user?.id, authLoading, reloadKey])

  useEffect(() => {
    setTermRecord(null)
    if (!user || !selectedQuiz || !adaptiveSessions.some(row => row.quiz_id === selectedQuiz)) return
    let cancelled = false
    const loadTerms = async () => {
      try {
        const [termsResult, statesResult] = await Promise.all([
          supabase.from('active_quiz_terms').select('id, term_text').eq('quiz_id', selectedQuiz)
            .order('term_text').limit(500),
          supabase.from('adaptive_term_state').select('term_id, certified_at')
            .eq('user_id', user.id).eq('quiz_id', selectedQuiz).limit(500),
        ])
        if (termsResult.error) throw termsResult.error
        if (statesResult.error) throw statesResult.error
        if (!cancelled) setTermRecord({
          quizId: selectedQuiz,
          terms: (termsResult.data || []) as TermRow[],
          states: (statesResult.data || []) as TermState[],
        })
      } catch (error) {
        console.error('Error loading term readiness:', error)
        if (!cancelled) setLoadError(true)
      }
    }
    void loadTerms()
    return () => { cancelled = true }
  }, [user?.id, selectedQuiz, adaptiveSessions])

  const quizzes = useMemo(() => {
    const linkByTyped = new Map(typedLinks.map(link => [link.typed_quiz_id, link.options_quiz_id]))
    const metaById = new Map(allQuizMeta.map(meta => [meta.id, meta]))
    const active = new Set([...attempts.map(row => row.quiz_id), ...adaptiveSessions.map(row => row.quiz_id)])
    if (selectedQuiz) active.add(selectedQuiz)
    const ids = new Set([...active].map(id => linkByTyped.get(id) || id))
    return [...ids].map(id => metaById.get(id)).filter((meta): meta is QuizMeta => Boolean(meta && meta.response_mode!=='typed'))
      .sort((a, b) => (areaNames[a.category_id] || '').localeCompare(areaNames[b.category_id] || '') || a.title.localeCompare(b.title))
  }, [attempts, adaptiveSessions, typedLinks, allQuizMeta, areaNames, selectedQuiz])
  const areas = useMemo(() => [...new Set(quizzes.map(row => row.category_id))]
    .map(id => [id, areaNames[id] || 'Other content'] as [string, string]), [quizzes, areaNames])
  const pack = quizzes.find(q=>q.id===selectedQuiz) ?? quizzes[0]
  const selectedArea = pack?.category_id ?? ''
  useEffect(()=>{
    if (pack && selectedQuiz!==pack.id) setSelectedQuiz(pack.id)
  },[pack,selectedQuiz])
  const selectedAttempts = useMemo(
    () => attempts.filter(attempt => attempt.quiz_id === selectedQuiz),
    [attempts, selectedQuiz],
  )
  const selectedTypedQuizId = typedLinks.find(link => link.options_quiz_id === selectedQuiz)?.typed_quiz_id
  const typedAttempts = useMemo(() => attempts.filter(row => row.quiz_id === selectedTypedQuizId),
    [attempts, selectedTypedQuizId])
  const selectedSessions = useMemo(() => adaptiveSessions.filter(row => row.quiz_id === selectedQuiz),
    [adaptiveSessions, selectedQuiz])
  const selectedTrials = useMemo(() => {
    const ids = new Set(selectedSessions.map(row => row.id))
    return adaptiveTrials.filter(row => ids.has(row.session_id))
  }, [adaptiveTrials, selectedSessions])
  const selectedUnlock = useMemo(() => unlockedOptionsPacks(attempts,
    new Set(unlocks.map(row => row.quiz_id))).has(selectedQuiz), [attempts, unlocks, selectedQuiz])
  const typedSource = useMemo(() => recognisesEarlierTimings(typedAttempts)
    ? typedAttempts : typedAttempts.filter(attempt => attempt.attempt_purpose !== null), [typedAttempts])
  const typed = typing && !!selectedTypedQuizId
  const chooseOpen = selectedUnlock || selectedSessions.some(s=>s.kind==='baseline' && s.status==='completed')
  const areaPacks = quizzes.filter(q=>q.category_id===selectedArea)
  const mastered = useMemo(()=>{
    const packs = new Map<string,QuizAttempt[]>()
    for (const row of attempts) {
      if (!packs.has(row.quiz_id)) packs.set(row.quiz_id,[])
      packs.get(row.quiz_id)!.push(row)
    }
    return new Set(Array.from(packs).filter(([,rows])=>aimDays(rows).length>=2).map(([id])=>id))
  },[attempts])
  function selectPack(id:string, type=false) {
    setSelectedQuiz(id)
    setTyping(type)
    const url = new URL(window.location.href)
    url.searchParams.set('id',id)
    url.searchParams.set('chart',type?'typed':'choose')
    window.history.replaceState(window.history.state,'',url)
  }

  if (loading || authLoading || !user) return <LoadingMark label="Loading your progress…"/>

  return <div className={'pr-v2 '+outfit.className}>
    <header>
      <Link href="/" className="pr-logo" aria-label="BehaviorLingo home">behavior<svg viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" d="M36 0H64V36H100V64H64V100H36V64H0V36H36Z"/></svg>lingo</Link>
      {pack && <Link href={'/category?id='+encodeURIComponent(pack.category_id)+'#pack-'+pack.id}>← Pack map</Link>}
    </header>
    <main>
      {loadError ? <section role="alert"><h1>Couldn’t load your progress</h1>
        <button className="pr-primary" onClick={()=>setReloadKey(value=>value+1)}>Try again</button></section> :
      !pack ? <section><h1>My progress</h1><p>Your record starts with your first pack.</p><Link className="pr-primary" href="/">Choose a pack →</Link></section> :
      <>
        <aside>
          <h1>My progress</h1>
          <p className="pr-count">{quizzes.filter(q=>mastered.has(q.id)).length} of {quizzes.length} recorded packs mastered</p>
          <div className="pr-filters">
            <label>Area<select value={selectedArea} onChange={e=>selectPack(quizzes.find(q=>q.category_id===e.target.value)!.id)}>
              {areas.map(([id,name])=><option key={id} value={id}>{name}</option>)}
            </select></label>
            <label>Pack<select value={pack.id} onChange={e=>selectPack(e.target.value)}>
              {areaPacks.map(q=><option key={q.id} value={q.id}>{title(q.title)}{mastered.has(q.id)?' ✓':''}</option>)}
            </select></label>
          </div>
          <details className="pr-areas"><summary>Progress by area</summary>
            {areas.map(([id,name])=>{
              const list=quizzes.filter(q=>q.category_id===id)
              return <button key={id} onClick={()=>selectPack(list[0].id)}><span>{name}</span><strong>{list.filter(q=>mastered.has(q.id)).length} / {list.length}</strong></button>
            })}
            <p>Mastered packs out of those in your record.</p>
          </details>
        </aside>
        <div className="pr-content">
          <h2>{title(pack.title)}</h2>
          <div className="pr-modes" role="group" aria-label="Sprint type">
            <button aria-pressed={!typed} onClick={()=>selectPack(pack.id)}>Choose the term</button>
            {selectedTypedQuizId && <button aria-pressed={typed} onClick={()=>selectPack(pack.id,true)}>Type the term</button>}
          </div>
          <SprintRecord key={user.id+pack.id+String(typed)} rows={typed ? typedSource : selectedAttempts}
            user={user.id} quiz={typed ? selectedTypedQuizId! : pack.id} typed={typed} open={typed ? selectedUnlock : chooseOpen}
            teaching={selectedSessions.filter(s=>s.kind==='teaching' && s.status==='completed' && s.completed_at).map(s=>londonToday(new Date(s.completed_at!)))}/>
          {selectedSessions.length>0 && (termRecord?.quizId===selectedQuiz
            ? <AdaptiveTermProgress key={pack.id} terms={termRecord.terms} states={termRecord.states}
              sessions={selectedSessions} trials={selectedTrials} timings={timingEvidence.filter(t=>t.quiz_id===selectedQuiz)} unlocked={selectedUnlock}/>
            : <LoadingMark inline label="Checking term readiness…"/>)}
        </div>
      </>}
    </main>
    <Footer />
  </div>
}
