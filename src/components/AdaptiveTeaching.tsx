'use client'

import { useFluencyFeedback } from './FluencyFeedback'
import LoadingMark from '@/components/LoadingMark'
import { useEffect, useRef, useState } from 'react'
import { PracticeFrame, Definition, Readiness } from './PracticeFrame'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'

type TeachingView =
  | { status: 'in_progress'; sessionId: string; ordinal: number; answered: number;
      total: number; ready: number; terms: number; definition: string;
      example: string | null; supportLevel: 0 | 1 | 2;
      options: { id: string; text: string }[] }
  | { status: 'completed'; sessionId: string; correct: number; answered: number;
      ready: number; terms: number; unlocked: boolean }
  | { status: 'unlocked' }

type Feedback = { status: 'feedback'; correct: boolean; correctTerm: string; next: TeachingView }

export default function AdaptiveTeaching({ quizId, title, back }: { quizId: string; title: string; back:string }) {
  const reports = useFluencyFeedback()
  const [view, setView] = useState<TeachingView | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)
  const sending = useRef(false)
  const displayedAt = useRef(0)

  const begin = async () => {
    setBusy(true)
    setError('')
    try {
      const { data, error: startError } = await supabase.rpc('adaptive_begin_teaching', {
        p_quiz_id: quizId,
      })
      if (startError) throw startError
      reports.clear()
      setView(data as TeachingView)
      setFeedback(null)
      setSelected(null)
      displayedAt.current = performance.now()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not start learning set')
    } finally { setBusy(false) }
  }

  useEffect(() => { void begin() /* Start or resume on entry. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quizId])

  const askForHelp = async (level: 1 | 2) => {
    if (sending.current || view?.status !== 'in_progress' || feedback) return
    sending.current = true
    setBusy(true)
    setError('')
    try {
      const { data, error: helpError } = await supabase.rpc('adaptive_choose_help', {
        p_session_id: view.sessionId, p_ordinal: view.ordinal, p_level: level,
      })
      if (helpError) throw helpError
      setView(data as TeachingView)
      setSelected(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not show help')
    } finally { sending.current = false; setBusy(false) }
  }

  const answer = async (termId: string | null, dontKnow: boolean) => {
    if (sending.current || view?.status !== 'in_progress' || feedback) return
    sending.current = true
    setBusy(true)
    setError('')
    try {
      const { data, error: saveError } = await supabase.rpc('adaptive_answer_teaching', {
        p_session_id: view.sessionId, p_ordinal: view.ordinal,
        p_selected_term_id: termId, p_dont_know: dontKnow,
        p_latency_ms: Math.min(1800000, Math.max(0, Math.round(performance.now() - displayedAt.current))),
      })
      if (saveError) throw saveError
      setFeedback(data as Feedback)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save response. Please retry.')
    } finally { sending.current = false; setBusy(false) }
  }

  const continueAfterFeedback = () => {
    if (!feedback) return
    setView(feedback.next)
    setFeedback(null)
    setSelected(null)
    displayedAt.current = performance.now()
  }

  const active = view?.status === 'in_progress' ? view : null
  const sprint = '/quiz?id='+encodeURIComponent(quizId)+'&stage=timing'
  return <PracticeFrame stage="Build accuracy" title={title} back={back} busy={!!active && busy}
    exit={active ? 'Exit to map' : 'Pack map'} answered={active ? active.answered + (feedback ? 1 : 0) : undefined}
    total={active?.total} ready={active ? active.ready+' of '+active.terms+' terms ready' : undefined}>
    {!view && <section className="pv-result">
      {busy ? <LoadingMark inline label="Preparing your set…"/> : <h1>Couldn’t start this set</h1>}
      {!busy && <button className="pv-main" onClick={() => void begin()}>Try again</button>}
    </section>}
    {view?.status === 'unlocked' && <section className="pv-result">
      {reports.review}
      <h1>Accuracy goal reached</h1>
      <p>You’ve already unlocked fluency practice. Start a sprint or return to your pack map.</p>
      <div className="pv-actions"><Link className="pv-main" href={sprint}>Choose the term →</Link>
        <Link href={back}>Pack map</Link></div>
    </section>}
    {view?.status === 'completed' && <section className="pv-result" aria-live="polite">
      {reports.review}
      <h1>{view.correct} of {view.answered} correct</h1>
      <p>{view.unlocked ? 'Your accuracy goal is complete.' : 'Your learning set is saved.'}</p>
      <Readiness ready={view.ready} total={view.terms}/>
      <div className="pv-actions">
        {!view.unlocked && <button className="pv-main" onClick={() => void begin()} disabled={busy}>
          {busy ? 'Preparing…' : 'Start another set →'}
        </button>}
        <Link className={view.unlocked ? 'pv-main' : undefined} href={sprint}>Choose the term →</Link>
      </div>
    </section>}
    {active && reports.flag({quizId,mode:'teaching',sessionId:active.sessionId,
      ordinal:active.ordinal,prompt:active.definition,choices:active.options.map(t=>t.text),example:active.example},busy)}
    {active && <Definition key={active.sessionId+':'+active.ordinal} text={active.definition} options={active.options}
      selected={selected} select={setSelected} busy={busy} example={active.example} feedback={feedback}>
      <div className="pv-actions">
        {feedback ? <button autoFocus className="pv-main" onClick={continueAfterFeedback}>
          {feedback.next.status === 'in_progress' ? 'Next definition →' : 'See results →'}
        </button> : <>
          <button className="pv-main" disabled={busy || !selected} onClick={() => void answer(selected,false)}>
            {busy ? 'Please wait…' : 'Check answer →'}
          </button>
          <button disabled={busy} onClick={() => void answer(null,true)}>I don’t know</button>
        </>}
      </div>
      {!feedback && active.supportLevel < 2 && <div className="pv-help">
        <span>Need a hand?</span>
        {active.supportLevel === 0 && <button disabled={busy} onClick={() => void askForHelp(1)}>Fewer options</button>}
        <button disabled={busy} onClick={() => void askForHelp(2)}>Example + fewer options</button>
      </div>}
      {!feedback && <p className="pv-note">{active.supportLevel > 0 ?
        'You’re practising with help. This answer won’t count towards readiness.' :
        'Answer correctly without help in two completed sessions to make a term ready.'}</p>}
    </Definition>}
    {error && <p role="alert">{error}</p>}
  </PracticeFrame>
}
