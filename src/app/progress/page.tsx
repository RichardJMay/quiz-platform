'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useAuth } from '../../contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import { AccuracyByAttempt, CumulativeRecord } from './PathwayCharts'
import { completedAttempts, cumulativeRecord, fluencyPoints, type ProgressAttempt } from './progress-records'
import { recognisesEarlierTimings } from '@/lib/learning-stage'
import { adaptiveAccuracyAttempts, cumulativeWithAdaptive, type AdaptiveSessionRecord, type AdaptiveTrialRecord, type AdaptiveUnlock, type TimingTermEvidence } from './adaptive-progress'
import { londonToday } from '../../lib/daily-progress'
import OptionsFluencyProgress from './OptionsFluencyProgress'
import ContextPracticeRecord from '@/components/ContextPracticeRecord'
import { AdaptiveTermProgress, type TermRow, type TermState } from './AdaptiveTermProgress'
import { unlockedOptionsPacks } from '@/lib/options-unlock'
import TypedFluencyChart from './TypedFluencyChart'
import { typedTimingPoints } from '../../lib/typed-fluency'

type ResponseMode = 'options' | 'typed'
type QuizMeta = { id: string; title: string; category_id: string; response_mode: ResponseMode | null }
type PackLink = { typed_quiz_id: string; options_quiz_id: string }

interface QuizAttempt extends ProgressAttempt {
  user_id: string
  student_name: string
}

const ACCURACY_AIM = 100
const FLUENCY_AIMS: Record<ResponseMode, number> = { options: 14, typed: 6 }
const EXCLUDED_ATTEMPT_IDS = new Set([
  '157f465a-957c-46bf-b523-0b56134d5118',
  '163bbf23-690b-4530-961d-c1d2edb702b2',
])

const formatDate = (value: string) =>
  new Intl.DateTimeFormat('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(value))

function AreaSelector({ areas, selectedArea, onSelect }: {
  areas: [string, string][]
  selectedArea: string
  onSelect: (areaId: string) => void
}) {
  const menuRef = useRef<HTMLDetailsElement>(null)
  const selected = areas.find(([id]) => id === selectedArea)?.[1]
  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) menuRef.current?.removeAttribute('open')
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [])

  return <div className="bl-pack-selector">
    <span>Content area</span>
    <details ref={menuRef} onKeyDown={event => {
      if (event.key === 'Escape') {
        menuRef.current?.removeAttribute('open')
        menuRef.current?.querySelector('summary')?.focus()
      }
    }}>
      <summary aria-label={`Content area: ${selected ?? 'Choose an area'}`}>
        <span>{selected}</span>
        <span aria-hidden="true">⌄</span>
      </summary>
      <div className="bl-pack-selector-menu" role="group" aria-label="Choose a content area">
        {areas.map(([id, name]) => <button key={id} type="button"
          aria-current={id === selectedArea ? 'true' : undefined}
          onClick={() => {
            onSelect(id)
            menuRef.current?.removeAttribute('open')
            menuRef.current?.querySelector('summary')?.focus()
          }}>
          {name}
        </button>)}
      </div>
    </details>
  </div>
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
    const ids = new Set([...active].map(id => linkByTyped.get(id) || id))
    return [...ids].map(id => metaById.get(id)).filter((meta): meta is QuizMeta => Boolean(meta))
      .sort((a, b) => (areaNames[a.category_id] || '').localeCompare(areaNames[b.category_id] || '') || a.title.localeCompare(b.title))
  }, [attempts, adaptiveSessions, typedLinks, allQuizMeta, areaNames])
  const areas = useMemo(() => [...new Set(quizzes.map(row => row.category_id))]
    .map(id => [id, areaNames[id] || 'Other content'] as [string, string]), [quizzes, areaNames])
  const selectedArea = quizzes.find(quiz => quiz.id === selectedQuiz)?.category_id || areas[0]?.[0] || ''
  const selectedAttempts = useMemo(
    () => attempts.filter(attempt => attempt.quiz_id === selectedQuiz),
    [attempts, selectedQuiz],
  )
  const selectedMeta = quizzes.find(quiz => quiz.id === selectedQuiz)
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
  const accuracyAttempts = useMemo(() => completedAttempts([
    ...selectedAttempts, ...adaptiveAccuracyAttempts(selectedSessions, selectedTrials),
  ]), [selectedAttempts, selectedSessions, selectedTrials])
  const cumulative = useMemo(() => {
    const old = cumulativeRecord(attempts)
    const mastered = new Set<string>()
    const fluent = new Set<string>()
    for (const id of new Set(attempts.map(row => row.quiz_id))) {
      const record = cumulativeRecord(attempts.filter(row => row.quiz_id === id))
      if (record.at(-1)?.accuracyMastered) mastered.add(id)
      if (record.at(-1)?.fluencyMastered) fluent.add(id)
    }
    return cumulativeWithAdaptive(old, adaptiveSessions, unlocks, mastered, attempts, fluent)
  }, [attempts, adaptiveSessions, unlocks])
  const fluencyAim = FLUENCY_AIMS[selectedMeta?.response_mode ?? 'options']
  const latest = useMemo(() => fluencyPoints(selectedAttempts).at(-1)?.attempt, [selectedAttempts])
  const typedSource = useMemo(() => recognisesEarlierTimings(typedAttempts)
    ? typedAttempts : typedAttempts.filter(attempt => attempt.attempt_purpose !== null), [typedAttempts])
  const typedObserved = useMemo(() => typedTimingPoints(typedSource, EXCLUDED_ATTEMPT_IDS), [typedSource])

  const chartOpened = useRef(false)
  useEffect(() => {
    if (loading || authLoading || !user || !selectedQuiz || chartOpened.current) return
    const query = new URLSearchParams(window.location.search)
    if (query.get('id') !== selectedQuiz) return
    const chart = query.get('chart')
    if (chart !== 'choose' && chart !== 'typed') return
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById('chart-' + chart)
      if (target) {
        target.scrollIntoView({block:'start'})
        chartOpened.current = true
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [loading, authLoading, user, selectedQuiz])

  if (loading || authLoading || !user) return <div className="bl-page bl-loading min-h-screen">
    <div className="bl-loader" aria-hidden="true"><span /><span /><span /><span /></div>
    <p className="bl-kicker">Loading performance record</p>
  </div>

  if (loadError) return <div className="bl-page bl-progress-page">
    <main className="bl-container bl-progress-main">
      <section className="bl-progress-empty" role="alert">
        <h1>We couldn’t load your progress.</h1>
        <p>Your record may still be available. Try again before starting another timing.</p>
        <button className="bl-button" onClick={() => setReloadKey(value => value + 1)}>Try again</button>
        <Link href="/">Return home</Link>
      </section>
    </main>
  </div>

  return <div className="bl-page bl-progress-page">
    <header className="bl-header bl-category-header">
      <div className="bl-container bl-header-inner">
        <Link href="/" className="bl-wordmark" aria-label="BehaviorLingo home">
          <span className="bl-wordmark-mark">BL</span>
          <span>behavior<span>lingo</span></span>
        </Link>
        <nav className="bl-progress-nav" aria-label="Progress navigation">
          {selectedMeta && <Link href={'/category?id='+encodeURIComponent(selectedMeta.category_id)+'#pack-'+selectedMeta.id}>Pack map</Link>}
          <Link href="/">Home</Link>
        </nav>
      </div>
    </header>

    <main className="bl-container bl-progress-main">
      <section className="bl-progress-intro">
        <div><p className="bl-kicker">Performance record</p>
          <h1>Your practice, accuracy and speed.</h1>
          <div className="bl-progress-rules">
            <p><strong>Accuracy record</strong><span>Every completed attempt, including timed practice.</span></p>
            <p><strong>Fluency aims</strong><span>Options: 14/min on the first daily timing or a same-day average of three consecutive independent timings, each at 100%. Typed: 6/min on the daily probe.</span></p>
          </div>
        </div>
        {areas.length > 0 && <AreaSelector areas={areas} selectedArea={selectedArea}
          onSelect={areaId => setSelectedQuiz(quizzes.find(quiz => quiz.category_id === areaId)!.id)} />}
      </section>

      {quizzes.length === 0 ? <section className="bl-progress-empty">
        <span>NO_ATTEMPTS_RECORDED</span>
        <h2>Your performance record starts with a pack attempt.</h2>
        <p>First, work toward getting every answer right. After two perfect sessions without prompts, you can start timed practice.</p>
        <button className="bl-button" onClick={() => router.push('/')}>
          Choose a pack <span>→</span>
        </button>
      </section> : <>
        <nav className="bl-progress-pack-list" aria-label={`Packs in ${areaNames[selectedArea] || 'this area'}`}>
          {quizzes.filter(quiz => quiz.category_id === selectedArea).map(quiz => <button
            key={quiz.id} type="button" aria-current={selectedQuiz === quiz.id ? 'page' : undefined}
            onClick={() => setSelectedQuiz(quiz.id)}>{quiz.title}</button>)}
        </nav>
        <section className="bl-trajectory-panel bl-accuracy-panel" aria-label="Accuracy by attempt">
          <div className="bl-panel-heading"><div>
            <p className="bl-kicker">01 · Accuracy</p><h2>{selectedMeta?.title}</h2>
          </div><div className="bl-model-state"><i /><span>{accuracyAttempts.length} completed attempt{accuracyAttempts.length === 1 ? '' : 's'}</span></div></div>
          <AccuracyByAttempt attempts={accuracyAttempts} />
          {selectedSessions.length > 0 && <p className="bl-chart-note">Adaptive sets sample terms for practice, so their percentages may cover different terms. Term readiness below uses independent answers across completed sets.</p>}
        </section>

        {selectedSessions.length > 0 && (termRecord?.quizId === selectedQuiz
          ? <AdaptiveTermProgress terms={termRecord.terms} states={termRecord.states}
            sessions={selectedSessions} trials={selectedTrials} timings={timingEvidence.filter(t => t.quiz_id === selectedQuiz)} unlocked={selectedUnlock} />
          : <section className="bl-trajectory-panel"><p>Loading term readiness…</p></section>)}

        <div id="chart-choose" style={{scrollMarginTop:100}} />
        {latest ? <>
          <OptionsFluencyProgress records={selectedAttempts} learnerId={user.id} quizId={selectedQuiz}
            title={selectedMeta?.title || 'Options practice'} accuracyReady={selectedUnlock}
            teachingDates={selectedSessions.filter(s => s.kind === 'teaching' && s.status === 'completed' && s.completed_at).map(s => londonToday(new Date(s.completed_at!)))} />
      </> : <section className="bl-trajectory-panel" aria-label="Daily timings">
        <div className="bl-panel-heading"><div>
          <p className="bl-kicker">02 · Options fluency</p><h2>{selectedMeta?.title}</h2>
        </div></div>
        <div className="bl-fluency-locked">
          {!selectedUnlock && !selectedSessions.some(s => s.kind === 'baseline' && s.status === 'completed') && <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
            <rect x="12" y="28" width="40" height="29" rx="3" stroke="currentColor" strokeWidth="4" />
            <path d="M21 28v-9a11 11 0 0 1 22 0v9" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
            <circle cx="32" cy="41" r="3" fill="currentColor" />
          </svg>}
          <p>{selectedUnlock || selectedSessions.some(s => s.kind === 'baseline' && s.status === 'completed')
            ? 'Take a daily timing to start your 90-day progress record. Accuracy practice remains available alongside timings.'
            : 'Complete the baseline to start daily timings and accuracy teaching.'}</p>
          <Link className="bl-button" href={`/quiz?id=${selectedQuiz}`}>Choose practice →</Link>
        </div>
      </section>}

        {selectedTypedQuizId && <section id="chart-typed" style={{scrollMarginTop:100}} className="bl-trajectory-panel" aria-label="Typed fluency">
          <div className="bl-panel-heading"><div>
            <p className="bl-kicker">03 · Typed fluency</p><h2>{selectedMeta?.title}</h2>
          </div><div className="bl-model-state"><i /><span>{typedObserved.length} timed attempt{typedObserved.length === 1 ? '' : 's'}</span></div></div>
          {typedObserved.length ? <>
            <TypedFluencyChart points={typedObserved} aim={FLUENCY_AIMS.typed} />
            <div className="bl-chart-key">
              <span><i className="bl-key-point" />Corrects · dots</span>
              <span><b className="bl-typed-error-key" aria-hidden="true">×</b>Errors · crosses</span>
              <span><i className="bl-typed-floor-key" />Counting-time bar</span>
              <span><i className="bl-key-point" style={{ opacity: 0.28 }} />Later or supported practice · faint</span>
            </div>
            <p className="bl-chart-note">Observed typed performance on a 90-day PT-style chart, from 0.1–30 responses/min. Dark points are the first eligible independent daily timing. Later and supported runs are faint. The aim is 6 correct/min with every answer correct.</p>
            <p className="bl-chart-note">Each short bar marks one response in that timing’s counting period (1 ÷ minutes). Zero counts are shown below their bar, not as positive rates. Rates outside the chart’s scale are marked at its edge; actual values remain in the record. Days without timings remain blank. There is no fitted curve or uncertainty band.</p>
          </> : <div className="bl-fluency-locked"><p>{selectedUnlock
            ? 'Typed practice is available. The graph will appear after your first typed sprint.'
            : 'Complete the options accuracy pathway to unlock typed sprints.'}</p></div>}
        </section>}

        <section className="bl-history-panel">
          <div className="bl-panel-heading bl-panel-heading-compact"><div>
            <p className="bl-kicker">Attempt record</p><h2>Recent completed attempts</h2>
          </div></div>
          <div className="bl-history-scroll"><table>
            <thead><tr><th>Attempt</th><th>Date</th><th>Accuracy</th><th>Hint</th><th>Rate</th><th>Status</th></tr></thead>
            <tbody>{accuracyAttempts.slice().reverse().slice(0, 10).map((attempt, reverseIndex) => {
              const attemptNumber = accuracyAttempts.length - reverseIndex
              const meetsAim = Number(attempt.accuracy_percentage) >= ACCURACY_AIM &&
                Number(attempt.fluency_rate) >= fluencyAim && !attempt.assistance_used && !attempt.hint_used_any && attempt.attempt_purpose !== 'accuracy_probe' && attempt.attempt_purpose !== 'accuracy_practice'
              return <tr key={attempt.id}>
                <td>A{String(attemptNumber).padStart(2, '0')}</td>
                <td>{formatDate(attempt.completed_at)}</td>
                <td>{Number(attempt.accuracy_percentage).toFixed(0)}%</td>
                <td>{attempt.hint_used_any === null ? 'Unknown' : attempt.hint_used_any ? attempt.quizzes?.response_mode === 'typed' ? 'Letter prompt' : 'Example' : attempt.fewer_options_used ? 'Fewer options' : 'No'}</td>
                <td>{attempt.attempt_purpose?.startsWith('accuracy') ? '—' : `${Number(attempt.fluency_rate).toFixed(1)}/min`}</td>
                <td><span className={meetsAim ? 'is-met' : 'is-building'}>
                  {meetsAim ? 'Timing aim met' : attempt.fewer_options_used ? 'Fewer options' : attempt.assistance_used ? 'Supported' : 'Practice'}
                </span></td>
              </tr>
            })}</tbody>
          </table></div>
        </section>

        {selectedQuiz && <ContextPracticeRecord quizId={selectedQuiz} />}

        <section className="bl-trajectory-panel" aria-label="Cumulative learning record">
          <div className="bl-panel-heading"><div>
            <p className="bl-kicker">04 · Cumulative record</p><h2>Practice adds up.</h2>
          </div></div>
          <CumulativeRecord points={cumulative} />
        </section>
      </>}
    </main>
  </div>
}
