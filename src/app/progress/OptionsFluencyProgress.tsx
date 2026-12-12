'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import bundleJson from './celeration-display-bundle.json'
import { isEligible, rawOptionsTimings, type AttemptRow, type CelerationResult } from './celeration-model'
import type { ProgressAttempt } from './progress-records'
import { calendarDay, dayDate, chartWindow, showTrend, MODEL_DISPLAY_DAYS, CHART_MIN_RATE, CHART_MAX_RATE, OPTIONS_FLUENCY_AIM } from '../../lib/daily-progress'
import styles from './OptionsFluencyProgress.module.css'

type RecordRow = ProgressAttempt & { user_id: string }
type ModelState = { key: string; result: CelerationResult | null; failed?: boolean }
const dayNumber = calendarDay
const dateLabel = (date: string) => new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', timeZone: 'UTC',
}).format(new Date(`${date}T12:00:00Z`))
const rateLabel = (value: number) => value < 0.1 ? value.toFixed(2) : value.toFixed(1)

function OptionsChart({ timings, model, teachingDates }: {
  timings: CelerationResult['timings']; model: CelerationResult | null; teachingDates: readonly string[]
}) {
  const clipId = useId().replace(/:/g, '')
  const W = 920, H = 470
  const margin = { left: 75, right: 32, top: 28, bottom: 80 }
  const window = chartWindow(timings[0].date)
  const first = window.start, last = window.end
  const x = (day: number) => margin.left + (day - first) / (last - first) * (W - margin.left - margin.right)
  const floor = CHART_MIN_RATE, ceiling = CHART_MAX_RATE
  const visibleTimings = timings.filter(t => dayNumber(t.date) >= first && dayNumber(t.date) <= last)
  const plotHeight = H - margin.top - margin.bottom
  const y = (rate: number) => margin.top + plotHeight *
    (1 - Math.log10(Math.min(ceiling, Math.max(floor, rate)) / floor) / Math.log10(ceiling / floor))
  const zeroY = H - margin.bottom + 18
  const plotY = (rate: number) => rate < floor ? zeroY : y(rate)
  const ticks: number[] = []
  for (let decade = floor; decade <= ceiling; decade *= 10) {
    for (const factor of [1, 2, 5]) if (decade * factor <= ceiling) ticks.push(decade * factor)
  }
  ticks.push(ceiling)
  const origin = model ? dayNumber(model.originDate) : first
  const curve = (series: 'corrects' | 'errors') => {
    const points = model?.trend || []
    const band = [...points.map(p => `${x(origin + p.dayIndex)},${y(p[series][2])}`),
      ...points.slice().reverse().map(p => `${x(origin + p.dayIndex)},${y(p[series][0])}`)].join(' ')
    const line = points.map(p => `${x(origin + p.dayIndex)},${y(p[series][1])}`).join(' ')
    const color = series === 'corrects' ? '#2f6f4e' : '#775333'
    return <g key={series}>
      {points.length > 1 && <polygon points={band} fill={color} opacity={series === 'corrects' ? 0.14 : 0.08} />}
      {points.length > 1 && <polyline points={line} fill="none" stroke={color} strokeWidth="2.8"
        strokeDasharray={series === 'errors' ? '7 4' : undefined} />}
      {points.length === 1 && <line x1={x(origin + points[0].dayIndex)} x2={x(origin + points[0].dayIndex)}
        y1={y(points[0][series][0])} y2={y(points[0][series][2])} stroke={color} strokeWidth="5" opacity="0.3" />}
    </g>
  }
  const labels = [0, 14, 28, 42, 56, 70, 89].map(offset => dayDate(first + offset))
  return <div className={styles.chartScroll} tabIndex={0} aria-label="Scrollable options fluency chart">
    <svg viewBox={`0 0 ${W} ${H}`} className={styles.chart} role="img"
      aria-label="Options correct and error responses per minute across calendar days on a logarithmic scale. Raw timings and model-based 95 percent bands are shown separately.">
      <defs><clipPath id={clipId}><rect x={margin.left - 5} y={margin.top - 5} width={W - margin.left - margin.right + 10} height={plotHeight + 31} /></clipPath></defs>
      <rect x={margin.left} y={margin.top} width={W - margin.left - margin.right} height={plotHeight}
        fill="#f4f1df" stroke="#152219" />
      {ticks.map(tick => <g key={tick}>
        <line x1={margin.left} x2={W - margin.right} y1={y(tick)} y2={y(tick)} stroke="#9aaa83" strokeWidth="0.5" />
        <text x={margin.left - 10} y={y(tick) + 4} textAnchor="end" className="bl-chart-tick">{Number(tick.toPrecision(3))}</text>
      </g>)}
      <line x1={margin.left} x2={W - margin.right} y1={y(OPTIONS_FLUENCY_AIM)} y2={y(OPTIONS_FLUENCY_AIM)} className="bl-aim-line" />
      <text x={W - margin.right - 5} y={y(OPTIONS_FLUENCY_AIM) - 8} textAnchor="end" className="bl-aim-label">Corrects aim {OPTIONS_FLUENCY_AIM}/min</text>
      <g clipPath={`url(#${clipId})`}>
      {model && <>{curve('corrects')}{curve('errors')}</>}
      {visibleTimings.map(t => {
        const cx = x(dayNumber(t.date))
        const r = t.firstIndependent ? 4.5 : 3
        const opacity = t.firstIndependent ? 1 : t.independent ? 0.4 : 0.2
        const title = `${dateLabel(t.date)} · ${rateLabel(t.correctsPerMinute)} correct/min · ${rateLabel(t.errorsPerMinute)} errors/min · ${t.independent ? 'Independent' : 'Supported or unclassified'} timing`
        return <g key={t.attemptId} opacity={opacity}>
          <title>{title}</title>
          <circle cx={cx} cy={plotY(t.correctsPerMinute)} r={r} fill={t.independent ? '#152219' : '#f4f1df'} stroke="#152219" />
          <path d={`M${cx - r},${plotY(t.errorsPerMinute) - r}l${2 * r},${2 * r}m0,${-2 * r}l${-2 * r},${2 * r}`}
            fill="none" stroke="#775333" strokeWidth="1.6" />
        </g>
      })}
      </g>
      {[...new Set(teachingDates)].filter(date => dayNumber(date) >= first && dayNumber(date) <= last).map(date =>
        <path key={date} d={`M${x(dayNumber(date)) - 4},${margin.top + 3}h8l-4,7z`} fill="#587447"><title>{dateLabel(date)} · Completed accuracy teaching</title></path>)}
      <text x={margin.left - 10} y={zeroY + 4} textAnchor="end" className="bl-chart-tick">0 / &lt;.1</text>
      {labels.map(date => <text key={date} x={x(dayNumber(date))} y={H - 31} textAnchor="middle" className="bl-chart-tick">{dateLabel(date)}</text>)}
      <text x={(W + margin.left - margin.right) / 2} y={H - 8} textAnchor="middle" className="bl-chart-axis">Calendar day</text>
      <text x="20" y={margin.top + plotHeight / 2} textAnchor="middle"
        transform={`rotate(-90 20 ${margin.top + plotHeight / 2})`} className="bl-chart-axis">Responses/min · ratio scale</text>
    </svg>
  </div>
}

export default function OptionsFluencyProgress({ records, learnerId, quizId, title, accuracyReady, teachingDates = [] }: {
  records: readonly RecordRow[]; learnerId: string; quizId: string; title: string; accuracyReady: boolean; teachingDates?: readonly string[]
}) {
  const attempts = useMemo((): AttemptRow[] => records.filter(r => r.user_id === learnerId).map(r => ({
    attempt_id: r.id, learner_id: r.user_id, quiz_id: r.quiz_id, response_mode: r.quizzes?.response_mode ?? '',
    total_questions: Number(r.total_questions), correct_answers: Number(r.correct_answers),
    incorrect_answers: Number(r.total_questions) - Number(r.correct_answers), total_time_minutes: Number(r.total_time_minutes),
    completed_at: r.completed_at, completed: r.completed, independent: r.independent,
    assistance_used: r.assistance_used, hint_used_any: r.hint_used_any, fewer_options_used: r.fewer_options_used,
    attempt_purpose: r.attempt_purpose,
  })), [records, learnerId])
  const raw = useMemo(() => rawOptionsTimings(attempts, learnerId, quizId, bundleJson.timeZone), [attempts, learnerId, quizId])
  const key = useMemo(() => JSON.stringify([learnerId, quizId, bundleJson.modelVersion, bundleJson.fittedOn, attempts]), [attempts, learnerId, quizId])
  const [state, setState] = useState<ModelState | null>(null)
  const cache = useRef(new Map<string, ModelState>())
  const cacheOwner = useRef(learnerId)

  useEffect(() => {
    if (cacheOwner.current !== learnerId) { cache.current.clear(); cacheOwner.current = learnerId }
    const saved = cache.current.get(key)
    if (saved) { setState(saved); return }
    if (!raw.length) { setState({ key, result: null }); return }
    let worker: Worker | undefined
    let active = true
    try {
      worker = new Worker(new URL('./celeration.worker.ts', import.meta.url))
      worker.onmessage = (event: MessageEvent<{ key: string; result?: CelerationResult | null; error?: boolean }>) => {
        if (!active || event.data.key !== key) return
        const next = { key, result: event.data.result ?? null, failed: event.data.error }
        if (!next.failed) {
          if (cache.current.size >= 4) cache.current.delete(cache.current.keys().next().value!)
          cache.current.set(key, next)
        }
        setState(next)
        worker?.terminate()
      }
      worker.onerror = () => { if (active) setState({ key, result: null, failed: true }); worker?.terminate() }
      worker.postMessage({ key, attempts, learnerId, quizId })
    } catch { setState({ key, result: null, failed: true }); worker?.terminate() }
    return () => { active = false; worker?.terminate() }
  }, [key, attempts, learnerId, quizId, raw.length])

  const current = state?.key === key ? state : null
  const model = current?.result ?? null
  const eligible = attempts.filter(isEligible)
  const floorExcluded = eligible.filter(a => a.total_time_minutes * 60 / a.total_questions <= bundleJson.speed.floorSecondsPerItem).length
  const latest = raw.at(-1)
  const displayModel = model && showTrend(model.evidence.nDays) ? model : null
  const change = displayModel?.change
  const days = model?.evidence.nDays ?? new Set(eligible.filter(a => a.total_time_minutes * 60 / a.total_questions > bundleJson.speed.floorSecondsPerItem).map(a => new Intl.DateTimeFormat('en-GB', { timeZone: bundleJson.timeZone }).format(new Date(a.completed_at)))).size
  const label = displayModel ? 'Your progress' : `${Math.min(days, MODEL_DISPLAY_DAYS)} of ${MODEL_DISPLAY_DAYS} daily checks`
  const independentLatest = raw.filter(t => t.independent).at(-1)
  const atAim = independentLatest && independentLatest.errorsPerMinute === 0 && independentLatest.correctsPerMinute >= OPTIONS_FLUENCY_AIM
  const feedback = !accuracyReady ? 'Recommended: a short accuracy learning set to strengthen terms still needing independent checks.'
    : atAim ? 'Your latest independent timing reached the rate and accuracy target. Keep practising to strengthen consistency.'
    : independentLatest && independentLatest.errorsPerMinute > 0 ? 'Keep the focus on correct answers. An accuracy learning set can help before your next timing.'
    : change && change.correctsPerMinute.perWeek[2] < 1 ? 'Your estimated correct-response rate has decreased across the record. Try an accuracy learning set and review difficult terms.'
    : change && change.correctsPerMinute.perWeek[0] > 1 ? 'Your correct-response rate is increasing across the record. Continue accurate practice toward the aim.'
    : displayModel ? 'The trend does not yet show a clear change. Continue daily checks and use accuracy practice for difficult terms.'
    : 'Take an independent daily timing to build your progress record. Use accuracy practice whenever you need it.'
  const supported = raw.filter(t => !t.independent).length

  return <>
    <section className="bl-trajectory-panel" aria-label="Options fluency">
      <div className="bl-panel-heading"><div><p className="bl-kicker">02 · Options fluency</p><h2>{title}</h2></div>
        <div className="bl-model-state"><i /><span>{label}</span></div></div>
      {raw.length ? <>
        <OptionsChart timings={raw} model={displayModel} teachingDates={teachingDates} />
        <div className="bl-chart-key">
          <span><i className="bl-key-point" />Correct responses ●</span>
          <span><i className="bl-key-point" style={{ background: '#775333' }} />Errors ×</span>
          <span><i className="bl-key-point" style={{ opacity: 0.3 }} />Later or supported practice</span>
          {displayModel && <span><i className="bl-key-observed" />Estimated trends · uncertainty</span>}
          {teachingDates.length > 0 && <span>▼ Accuracy teaching</span>}
        </div>
        <p className="bl-chart-note">The chart shows 90 calendar days on a fixed rate scale. Each day’s first independent timing is darker. Zero rates appear below the chart; rates above 30/min appear at its upper edge. Scroll sideways on a small screen.</p>
        {current === null && <p className={styles.notice} role="status">Updating your progress…</p>}
        {current?.failed && <p className={styles.notice}>The estimated trend is unavailable for this record. Your observed timings and mastery record are still available.</p>}
        {current && !current.failed && !model && <p className={styles.notice}>The trend needs completed independent fluency timings recorded without help. Older or supported runs remain in your activity record.</p>}
        {supported > 0 && <p className="bl-chart-note">{supported} supported or unclassified timing{supported === 1 ? ' is' : 's are'} shown as raw practice and excluded from the estimated trend.</p>}
        {floorExcluded > 0 && <p className={styles.notice}>{floorExcluded} independent timing{floorExcluded === 1 ? ' is' : 's are'} faster than this model can represent. Those timings remain visible and count under the existing mastery rules.</p>}
        {!displayModel && !current?.failed && <p className={styles.notice}>Building your progress record: {Math.min(days, MODEL_DISPLAY_DAYS)} of {MODEL_DISPLAY_DAYS} daily checks completed. Estimated curves appear after independent practice on five distinct days.</p>}
        <div className={styles.change}><strong>Your next step</strong><p>{feedback}</p>
          <a className="bl-button" href={`/quiz?id=${quizId}&stage=accuracy`}>Accuracy practice →</a>
          <a className="bl-button" href={`/quiz?id=${quizId}&stage=timing`}>Take a timing →</a>
        </div>
      </> : <p className={styles.notice}>Your options fluency graph will appear after your first completed timing.</p>}
    </section>
    {latest && <p className="bl-chart-note">Latest timing: {rateLabel(latest.correctsPerMinute)} correct/min · {rateLabel(latest.errorsPerMinute)} errors/min · {dateLabel(latest.date)}. Target: {OPTIONS_FLUENCY_AIM} correct/min with every answer correct. Pack mastery also requires independent accuracy readiness for every term.</p>}
    <details className={styles.technical}>
      <summary>Technical view · options model</summary>
      {change && <p>Estimated correct-response change: ×{change.correctsPerMinute.perWeek[1].toFixed(2)}/week, 95% range ×{change.correctsPerMinute.perWeek[0].toFixed(2)}–×{change.correctsPerMinute.perWeek[2].toFixed(2)}. Error-response change: ×{change.errorsPerMinute.perWeek[1].toFixed(2)}/week, 95% range ×{change.errorsPerMinute.perWeek[0].toFixed(2)}–×{change.errorsPerMinute.perWeek[2].toFixed(2)}. From {dateLabel(change.fromDate)} to {dateLabel(change.toDate)}.</p>}
      <p>Curves use all eligible historical timings, even when earlier observations are outside the 90-day display. They appear after five practice days. The 95% bands describe uncertainty in the estimated history, not the range of the next timing. Teaching markers show events, not evidence of cause.</p>
      <p>Options only. Daily beta-binomial accuracy and mean log(seconds/item − floor), with correlated learner–pack starting levels and trends. Time is log(1 + weeks). The browser uses a numerical accuracy grid and a conditional Gaussian speed update, using fixed exported population values.</p>
      <p>The primary change summary compares estimated start and end levels across the practised span. It is not the slope on the last day, a probability of improvement, or a forecast. Current packs use a population prior with extra quiz uncertainty when their ID has no fitted offset.</p>
      <p>These are provisional model-based ranges fitted to earlier options practice. Simulations show narrower-than-intended ranges for some unusual learning patterns. They do not certify retention, competence or mastery. Typed practice below retains the earlier model and an 80% band.</p>
      <p>Bundle: {bundleJson.modelVersion} · fitted {bundleJson.fittedOn}. {model ? `${model.evidence.nDays} modelled days; ${model.evidence.spanDays} day span.` : 'No options trend available yet.'}</p>
    </details>
  </>
}
