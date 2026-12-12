import type { ProgressAttempt } from '../app/progress/progress-records'

export type TypedTimingPoint = {
  id: string; date: string; completedAt: string; corrects: number; errors: number;
  minutes: number; correctRate: number; errorRate: number; recordFloor: number;
  dailyProbe: boolean; independent: boolean;
}
const dateKey = (value: string | null | undefined) => {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const date = new Date(value + 'T12:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : null
}
const londonDay = (value: string) => {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(value))
  const get = (kind: string) => parts.find(part => part.type === kind)!.value
  return `${get('year')}-${get('month')}-${get('day')}`
}

/** Observed data only. Corrects and errors share their actual counting time.
 * No fitted trend, estimated uncertainty or fabricated zero rate. */
export function typedTimingPoints(rows: readonly ProgressAttempt[], excludedIds: ReadonlySet<string> = new Set()): TypedTimingPoint[] {
  const seen = new Set<string>()
  return rows.filter(row => {
    const n = Number(row.total_questions), c = Number(row.correct_answers), m = Number(row.total_time_minutes)
    return !excludedIds.has(row.id) && row.completed !== false && Number.isFinite(Date.parse(row.completed_at))
      && [null, 'fluency_probe', 'fluency_practice'].includes(row.attempt_purpose)
      && Number.isInteger(n) && n > 0 && Number.isInteger(c) && c >= 0 && c <= n
      && Number.isFinite(m) && m > 0 && m <= 30
      && Number.isFinite(c / m) && Number.isFinite((n - c) / m) && Number.isFinite(1 / m)
  }).slice().sort((a, b) => a.completed_at.localeCompare(b.completed_at) || a.id.localeCompare(b.id))
    .map(row => {
      const corrects = Number(row.correct_answers), errors = Number(row.total_questions) - corrects
      const minutes = Number(row.total_time_minutes)
      const date = dateKey(row.learner_local_date) || dateKey(row.completed_day_ldn) || londonDay(row.completed_at)
      const independent = row.completed === true && row.independent === true && row.assistance_used === false
        && row.hint_used_any !== true && row.fewer_options_used !== true
      const key = `${row.quiz_id}:${date}`
      const dailyProbe = independent && row.attempt_purpose === 'fluency_probe' && !seen.has(key)
      if (dailyProbe) seen.add(key)
      return { id: row.id, date, completedAt: row.completed_at, corrects, errors, minutes,
        correctRate: corrects / minutes, errorRate: errors / minutes, recordFloor: 1 / minutes, dailyProbe, independent }
    })
}

/** Zero sits below its timing's floor as a chart convention, never as a rate. */
export function ptPlotRate(count: number, minutes: number): number {
  return count === 0 ? 0.5 / minutes : count / minutes
}
