'use client'

import ActivityHistory from './ActivityHistory'
import LoadingMark from '@/components/LoadingMark'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import { readConceptSession, type ConceptSession } from '@/lib/concept-practice'

export default function ConceptPractice({ quizId }: { quizId: string }) {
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
      setSession(next); setSelected(next.feedback?.selected_option_id ?? ''); setSummary(false)
    } catch {
      if (current === generation.current) setError(action === 'start'
        ? 'Could not start this practice. Please try again.'
        : 'Could not confirm that step was saved. Keep this page open and try again; the same step will not be counted twice.')
    } finally {
      if (current === generation.current) { busyRef.current = false; setBusy(false) }
    }
  }

  const title = session?.title ?? 'Principles: Schedules of Reinforcement 1'
  const feedback = session?.feedback
  const next = () => {
    if (session?.status === 'completed') setSummary(true)
    else void request('next')
  }

  if (loading) return <LoadingMark label="Preparing practice…"/>

  return <div className="bl-page bl-session-page bl-concept-page">
    <header className="bl-session-topbar"><div className="bl-session-shell bl-session-topbar-inner">
      <div className="bl-session-title"><span>Examples and nonexamples</span><strong>{title}</strong></div>
      <Link href="/" className="bl-session-exit" aria-label="Return home; saved practice can be resumed">Return home</Link>
    </div></header>
    <main className="bl-session-shell bl-workspace">
      {error && <div className="bl-concept-error" role="alert"><p>{error}</p></div>}
      {!unlocked ? <section className="bl-question-panel"><h1>Practice questions are locked.</h1>
          <p>Complete one Choose the term sprint at 14 or more correct per minute with no errors or help. A retry counts too.</p>
          <Link className="bl-button" href={`/quiz?id=${quizId}&stage=timing`}>Return to options practice →</Link></section>
          : !session ? <section className="bl-question-panel bl-concept-intro">
            <p className="bl-kicker">Put the terms to work</p><h1>Which example fits?</h1>
            <p>Read the term and choose the one scenario that fits. The other three are closely related nonexamples.</p>
            <p>Take your time. After each answer, you’ll see the feature that makes the difference.</p>
            <p className="bl-chart-note">11 questions · Untimed · Saved answers resume when you return</p>
            <button className="bl-button" disabled={busy} onClick={() => void request('start')}>
              {busy ? 'Opening practice…' : hasResume ? 'Continue practice' : 'Start practice'} →
            </button>
            <ActivityHistory quizId={quizId} concept/>
          </section>
            : summary ? <section className="bl-question-panel bl-concept-intro" aria-live="polite">
              <p className="bl-kicker">Practice complete</p><h1>{session.correct_answers} of {session.total} correct.</h1>
              <p>{session.correct_answers === session.total ? 'You distinguished every example in this set.' : 'Use the feedback to revisit the distinctions that were less clear.'}</p>
              <p>This untimed practice is recorded separately from your fluency sprints.</p>
              <div className="bl-response-actions">
                <Link className="bl-button" href={`/progress?id=${quizId}`}>View progress →</Link>
                <button className="bl-button bl-button-secondary" disabled={busy} onClick={() => void request('start')}>Practise again</button>
              </div>
              <ActivityHistory quizId={quizId} concept/>
            </section> : <>
              <section className="bl-live-status"><div className="bl-live-metrics bl-concept-metrics">
                <div><span>Question</span><strong>{session.ordinal + 1} / {session.total}</strong></div>
                <div><span>Correct</span><strong>{session.correct_answers}</strong></div>
                <div><span>Practice</span><strong className="bl-concept-untimed">Untimed</strong></div>
              </div><div className="bl-live-bars"><div><span>Pack progress</span><div className="bl-progress-track">
                <i style={{ width: `${100 * (session.ordinal + (session.answered ? 1 : 0)) / session.total}%` }} />
              </div></div></div></section>
              <section className="bl-question-panel">
                <div className="bl-question-label"><span>Target term</span><b>{String(session.ordinal + 1).padStart(2, '0')}</b></div>
                <h1 ref={questionHeading} tabIndex={-1}>{session.question.term}</h1>
                <fieldset className="bl-concept-options" disabled={busy || session.answered}>
                  <legend>{session.question.stem}</legend>
                  <div className="bl-concept-option-grid">{session.question.options.map((option, index) => {
                    const correct = feedback?.correct_option_id === option.option_id
                    const wrong = feedback && !feedback.is_correct && feedback.selected_option_id === option.option_id
                    return <label key={option.option_id} className={`bl-concept-option ${selected === option.option_id ? 'is-selected' : ''} ${correct ? 'is-correct' : ''} ${wrong ? 'is-incorrect' : ''}`}>
                      <input type="radio" name={`concept-${session.question.id}`} value={option.option_id}
                        checked={selected === option.option_id} onChange={() => setSelected(option.option_id)} />
                      <span><b className="bl-concept-letter">{String.fromCharCode(65 + index)}</b>{option.text}
                        {correct && <small>Correct example</small>}{wrong && <small>Your answer</small>}</span>
                    </label>
                  })}</div>
                </fieldset>
                {feedback && <div className={`bl-feedback ${feedback.is_correct ? 'is-correct' : 'is-incorrect'}`} role="status">
                  <span>{feedback.is_correct ? 'Correct example' : 'Here’s the distinction'}</span>
                  <p>{feedback.selected_feedback}</p>
                  {!feedback.is_correct && <><strong>The correct example</strong><p>{feedback.correct_text}</p><p>{feedback.correct_feedback}</p></>}
                </div>}
                <div className="bl-response-actions">{!session.answered
                  ? <button className="bl-button" disabled={!selected || busy} onClick={() => void request('answer')}>{busy ? 'Saving answer…' : 'Check answer'} →</button>
                  : <button className="bl-button" disabled={busy} onClick={next}>{busy ? 'Opening question…' : session.status === 'completed' ? 'View summary' : 'Next question'} →</button>}
                </div>
              </section>
            </>}
    </main>
  </div>
}
