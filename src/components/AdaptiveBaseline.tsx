'use client'

import { useFluencyFeedback } from './FluencyFeedback'
import LoadingMark from '@/components/LoadingMark'
import { useEffect, useRef, useState } from 'react'
import { PracticeFrame, Definition, Readiness } from './PracticeFrame'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import AdaptiveTeaching from '@/components/AdaptiveTeaching'

type BaselineView =
  | { status: 'in_progress'; sessionId: string; ordinal: number; answered: number;
      total: number; definition: string; options: { id: string; text: string }[] }
  | { status: 'completed'; sessionId: string; total: number; correct: number }

type PackSummary = { totalTerms: number; readyTerms: number }

export default function AdaptiveBaseline({quizId,title,back}: {quizId:string;title:string;back:string}) {
  const reports = useFluencyFeedback()
  const [view, setView] = useState<BaselineView | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [learning, setLearning] = useState(false)
  const [summary, setSummary] = useState<PackSummary | null>(null)
  const [summaryError, setSummaryError] = useState(false)
  const sending = useRef(false)
  const displayedAt = useRef(0)

  useEffect(() => {
    let active = true
    const begin = async () => {
      setBusy(true)
      setView(null)
      setError('')
      const {data,error:startError} = await supabase.rpc('adaptive_begin_baseline', {p_quiz_id:quizId})
      if (!active) return
      if (startError) setError(startError.message)
      else {
        setView(data as BaselineView)
        displayedAt.current = performance.now()
      }
      setBusy(false)
    }
    void begin().catch((cause) => {
      if (active) { setError(cause instanceof Error ? cause.message : 'Could not start baseline'); setBusy(false) }
    })
    return () => { active = false }
  }, [quizId])

  useEffect(() => {
    const completedView = view
    if (completedView?.status !== 'completed') return
    let active = true
    const loadSummary = async () => {
      setSummary(null)
      setSummaryError(false)
      const [terms, states] = await Promise.all([
        supabase.from('active_quiz_terms').select('id').eq('quiz_id', quizId),
        supabase.from('adaptive_term_state').select('term_id').eq('quiz_id', quizId).not('certified_at', 'is', null),
      ])
      if (terms.error) throw terms.error
      if (states.error) throw states.error
      if (active) setSummary({ totalTerms: terms.data?.length ?? completedView.total, readyTerms: (states.data || []).filter(state => (terms.data || []).some(term => term.id === state.term_id)).length })
    }
    void loadSummary().catch(error => {
      console.error('Could not load pack readiness:', error)
      if (active) setSummaryError(true)
    })
    return () => { active = false }
  }, [quizId, view?.status, view?.sessionId])

  const answer = async (termId: string | null, dontKnow: boolean) => {
    if (sending.current || view?.status !== 'in_progress') return
    sending.current = true
    setBusy(true)
    setError('')
    try {
      const { data, error: saveError } = await supabase.rpc('adaptive_answer_baseline', {
        p_session_id: view.sessionId,
        p_ordinal: view.ordinal,
        p_selected_term_id: termId,
        p_dont_know: dontKnow,
        p_latency_ms: Math.min(1800000, Math.max(0, Math.round(performance.now() - displayedAt.current))),
      })
      if (saveError) throw saveError
      setView(data as BaselineView)
      setSelected(null)
      displayedAt.current = performance.now()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save response. Please retry.')
    } finally {
      sending.current = false
      setBusy(false)
    }
  }

  if (learning) return <AdaptiveTeaching quizId={quizId} title={title} back={back}/>
  const active = view?.status === 'in_progress' ? view : null
  return <PracticeFrame title={title} stage="Baseline" back={back} busy={!!active && busy}
    exit={active ? 'Exit to map' : 'Pack map'} answered={active?.answered} total={active?.total}>
    {!view && <section className="pv-result">
      {busy ? <LoadingMark inline label="Preparing your baseline…"/> : <h1>Couldn’t start the baseline</h1>}
      {error && <p role="alert">{error}</p>}
      {!busy && <button className="pv-main" onClick={() => window.location.reload()}>Try again</button>}
    </section>}
    {view?.status === 'completed' && <section className="pv-result" aria-live="polite">
      {reports.review}
      <h1>{view.correct} of {view.total} correct</h1>
      <p>Your baseline is saved. Practise with feedback or try a timed sprint using the whole pack.</p>
      {summary ? <Readiness ready={summary.readyTerms} total={summary.totalTerms}/> :
        summaryError ? <p role="alert">Couldn’t load term readiness. You can still continue.</p> :
          <LoadingMark inline label="Checking term readiness…"/>}
      <div className="pv-actions">
        <button className="pv-main" onClick={() => setLearning(true)}>Build accuracy →</button>
        <Link href={'/quiz?id='+encodeURIComponent(quizId)+'&stage=timing'}>Choose the term →</Link>
      </div>
    </section>}
    {active && reports.flag({quizId,mode:'baseline',sessionId:active.sessionId,
      ordinal:active.ordinal,prompt:active.definition,choices:active.options.map(t=>t.text)},busy)}
    {active && <Definition key={active.sessionId+':'+active.ordinal} text={active.definition} options={active.options}
      selected={selected} select={setSelected} busy={busy}>
      {error && <p role="alert">{error}</p>}
      <div className="pv-actions">
        <button className="pv-main" disabled={busy || !selected} onClick={() => void answer(selected,false)}>
          {busy ? 'Saving…' : 'Submit answer →'}
        </button>
        <button disabled={busy} onClick={() => void answer(null,true)}>I don’t know</button>
      </div>
      <p className="pv-note">Choose the matching term. Take your time. You’ll see your score at the end.</p>
    </Definition>}
  </PracticeFrame>
}
