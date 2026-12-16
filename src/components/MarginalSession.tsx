'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { PracticeFrame } from '@/components/PracticeFrame'
import { useFluencyFeedback } from '@/components/FluencyFeedback'
import './marginal-practice.css'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import { readConceptSession, type ConceptSession } from '@/lib/concept-practice'

export default function MarginalSession({ quizId, title, count, back }: { quizId:string; title:string; count:number; back:string }) {
  const reports = useFluencyFeedback()
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [unlocked, setUnlocked] = useState(false)
  const [hasResume, setHasResume] = useState(false)
  const [session, setSession] = useState<ConceptSession | null>(null)
  const [selected, setSelected] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [summary, setSummary] = useState(false)
  const busyRef = useRef(false)
  const generation = useRef(0)
  const questionHeading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    const current = ++generation.current
    let active = true
    setLoading(true); setUnlocked(false); setHasResume(false); setSession(null); setSelected(''); setError(''); setSummary(false)
    busyRef.current = false; setBusy(false)
    if (!user) { setLoading(false); return () => { active = false; ++generation.current } }
    const load = async () => {
      const { data: access, error: accessError } = await supabase.rpc('context_practice_access', { p_quiz_id: quizId })
      if (accessError) throw accessError
      if (access !== true) { if (active && current === generation.current) setUnlocked(false); return }
      const { data, error: sessionError } = await supabase.from('concept_practice_sessions').select('id')
        .eq('user_id', user.id).eq('quiz_id', quizId).eq('status', 'in_progress').limit(1)
      if (sessionError) throw sessionError
      if (active && current === generation.current) { setUnlocked(true); setHasResume(Boolean(data?.length)) }
    }
    void load().catch(() => {
      if (active && current === generation.current) setError('Could not load practice questions. Reload the page to try again.')
    }).finally(() => { if (active && current === generation.current) setLoading(false) })
    return () => { active = false; ++generation.current }
  }, [quizId, user?.id])

  useEffect(() => { if (session) questionHeading.current?.focus() }, [session?.question.id])

  const request = async (action: 'start' | 'answer' | 'next') => {
    if (busyRef.current || !user || !unlocked || (action !== 'start' && !session)) return
    const current = generation.current
    busyRef.current = true; setBusy(true); setError('')
    try {
      const name = action === 'start' ? 'concept_practice_start' : action === 'answer' ? 'concept_practice_answer' : 'concept_practice_next'
      const args = action === 'start' ? { p_quiz_id: quizId }
        : action === 'answer' ? { p_session_id: session!.session_id, p_item_id: session!.question.id, p_option_id: selected }
          : { p_session_id: session!.session_id, p_item_id: session!.question.id }
      const { data, error: saveError } = await supabase.rpc(name, args)
      if (saveError) throw saveError
      const next = readConceptSession(data, quizId)
      if (current !== generation.current) return
      if (action === 'start' && session?.session_id !== next.session_id) reports.clear()
      setSession(next); setSelected(next.feedback?.selected_option_id ?? ''); setSummary(false)
    } catch {
      if (current === generation.current) setError(action === 'start'
        ? 'Could not start this practice. Please try again.'
        : 'Could not confirm that step was saved. Keep this page open and try again. Each step is counted once.')
    } finally {
      if (current === generation.current) { busyRef.current = false; setBusy(false) }
    }
  }

  const feedback = session?.feedback
  const next = () => {
    if (session?.status === 'completed') setSummary(true)
    else void request('next')
  }

  return <PracticeFrame title={session?.title || title} stage="Marginal differences" back={back}
    busy={busy} scenario={session && !summary ? session.ordinal+1 : undefined}
    answered={session && !summary ? session.ordinal+Number(session.answered) : undefined}
    total={session && !summary ? session.total : undefined}>
    <div className="md-practice">
      {error && <p role="alert">{error}</p>}
      {loading ? <p role="status">Preparing practice…</p>
        : !unlocked ? <section className="pv-result"><h1>Practice is locked.</h1>
          <p>Meet the Choose the term sprint aim for this pack to unlock Marginal differences.</p>
          <Link className="pv-main" href={back}>Back to pack map</Link></section>
        : !session ? <section className="pv-result">
          <h1>Which example fits?</h1>
          <p>Choose the one situation that fits the term. After each choice, you’ll see which detail makes the difference.</p>
          <p>{hasResume ? 'Your saved answers are ready.' : count + (count === 1 ? ' question' : ' questions')} · Untimed</p>
          <button className="pv-main" disabled={busy} onClick={() => void request('start')}>
            {busy ? 'Opening…' : hasResume ? 'Resume set' : 'Start set'} →
          </button></section>
        : summary ? <section className="pv-result" aria-live="polite">
          <h1>{session.correct_answers} of {session.total} correct</h1>
          <p>{session.correct_answers === session.total ? 'You distinguished every example in this set.' : 'Try another set to practise the distinctions you missed.'}</p>
          {reports.review}
          <div className="pv-actions"><Link className="pv-main" href={back}>Back to pack map</Link>
            <button className="pv-main" disabled={busy} onClick={() => void request('start')}>Practise again</button></div>
        </section> : <section className="md-question">
          <h1 ref={questionHeading} tabIndex={-1}>{session.question.term}</h1>
          {reports.flag({quizId,mode:'marginal',sessionId:session.session_id,ordinal:session.ordinal,
            questionId:session.question.id,prompt:session.question.term+' — '+session.question.stem,
            choices:session.question.options.map((o,i)=>String.fromCharCode(65+i)+'. '+o.text)},busy)}
          <fieldset disabled={busy || session.answered}>
            <legend>{session.question.stem}</legend>
            <div className="md-choices">{session.question.options.map((option,index) => {
              const correct = feedback?.correct_option_id === option.option_id
              const wrong = feedback && !feedback.is_correct && feedback.selected_option_id === option.option_id
              return <label key={option.option_id} className={correct ? 'md-correct' : wrong ? 'md-wrong' : selected === option.option_id ? 'md-picked' : ''}>
                <input type="radio" name={'concept-'+session.question.id} value={option.option_id}
                  checked={selected === option.option_id} onChange={() => setSelected(option.option_id)} />
                <span><b>{String.fromCharCode(65+index)}. </b>{option.text}
                  {correct && <strong> Correct answer</strong>}{wrong && <strong> Your choice</strong>}</span>
              </label>
            })}</div>
          </fieldset>
          {feedback && <div role="status" className="md-reason">
            <strong>{feedback.is_correct ? 'Correct' : 'What makes the difference?'}</strong>
            <p>{feedback.selected_feedback}</p>
            {!feedback.is_correct && <><strong>Correct answer</strong><p>{feedback.correct_text}</p><p>{feedback.correct_feedback}</p></>}
          </div>}
          <div className="pv-actions">{!session.answered
            ? <button className="pv-main" disabled={!selected || busy} onClick={() => void request('answer')}>{busy ? 'Saving…' : 'Check answer'}</button>
            : <button className="pv-main" disabled={busy} onClick={next}>{busy ? 'Opening…' : session.status === 'completed' ? 'View summary' : 'Next question'} →</button>}
          </div>
        </section>}
    </div>
  </PracticeFrame>
}
