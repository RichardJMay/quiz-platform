/** Display windows never truncate the history supplied to the model. */
export const OPTIONS_FLUENCY_AIM = 14
export const MODEL_DISPLAY_DAYS = 5
export const CHART_DAYS = 90
export const CHART_MIN_RATE = 0.1
export const CHART_MAX_RATE = 30
export const calendarDay = (date: string) => Math.floor(Date.parse(`${date.slice(0, 10)}T12:00:00Z`) / 86400000)
export const dayDate = (day: number) => new Date(day * 86400000).toISOString().slice(0, 10)
export function londonToday(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now)
  const part = (name: string) => parts.find(p => p.type === name)!.value
  return `${part('year')}-${part('month')}-${part('day')}`
}
export function chartWindow(firstDate: string, today = londonToday()) {
  const first = calendarDay(firstDate)
  const end = Math.max(first + CHART_DAYS - 1, calendarDay(today))
  return { start: end - CHART_DAYS + 1, end }
}
export function showTrend(days: number) { return days >= MODEL_DISPLAY_DAYS }

export type AimTiming = {
  id?: string; session_id?: string | null; learner_local_date?: string | null; completed_day_ldn?: string | null;
  total_time_minutes?: number | null;
  completed_at: string; attempt_purpose: string | null; completed: boolean | null;
  independent: boolean | null; assistance_used: boolean | null;
  hint_used_any?: boolean | null; fewer_options_used?: boolean | null;
  total_questions: number | null; correct_answers: number | null; fluency_rate: number;
}
/** An observed independent daily probe, never a model estimate or supported run. */
export function firstAimDate(rows: readonly AimTiming[], aim: number): string | null {
  const match = rows.filter(row => row.completed === true && row.independent === true &&
    row.assistance_used === false && row.hint_used_any !== true && row.fewer_options_used !== true &&
    row.attempt_purpose === 'fluency_probe' && Number(row.total_questions) > 0 &&
    Number(row.correct_answers) === Number(row.total_questions) && Number.isFinite(Number(row.fluency_rate)) &&
    Number(row.fluency_rate) >= aim && Number.isFinite(Date.parse(row.completed_at)))
    .slice().sort((a, b) => a.completed_at.localeCompare(b.completed_at))[0]
  return match?.completed_at ?? null
}
export function optionsTimingAccess(baselineCompleted: boolean, accuracyReady: boolean) {
  return baselineCompleted || accuracyReady
}

/** Earned options aim evidence. Test access is deliberately excluded. */
export function optionsAimDate(rows: readonly AimTiming[]): string | null {
  const sorted = rows.filter(r => r.completed !== false &&
    [null, 'fluency_probe', 'fluency_practice'].includes(r.attempt_purpose) &&
    Number(r.total_questions) > 0 && r.correct_answers !== null && r.fluency_rate != null && Number(r.correct_answers) >= 0 && Number(r.correct_answers) <= Number(r.total_questions) &&
    Number.isFinite(Number(r.fluency_rate)) && Number(r.fluency_rate) >= 0 && Number.isFinite(Date.parse(r.completed_at)) &&
    (r.total_time_minutes === undefined || (Number(r.total_time_minutes) > 0 && Number(r.total_time_minutes) <= 30)))
    .slice().sort((a,b) => (Date.parse(a.completed_at) - Date.parse(b.completed_at)) || (a.id ?? '').localeCompare(b.id ?? ''))
  const sessions = new Set<string>()
  const days = new Map<string, AimTiming[]>()
  const probeDays = new Set<string>()
  for (const r of sorted) {
    const session = r.session_id || r.id
    if (session && sessions.has(session)) continue
    if (session) sessions.add(session)
    const day = r.learner_local_date || r.completed_day_ldn || londonToday(new Date(r.completed_at))
    const independent = (r.attempt_purpose === null || (r.completed === true && r.independent === true)) &&
      r.assistance_used !== true && r.hint_used_any !== true && r.fewer_options_used !== true
    const perfect = Number(r.correct_answers) === Number(r.total_questions)
    // Keep the first eligible independent probe as the single-run route.
    if (independent && r.attempt_purpose !== 'fluency_practice' && !probeDays.has(day)) {
      probeDays.add(day)
      if (perfect && Number(r.fluency_rate) >= OPTIONS_FLUENCY_AIM) return r.completed_at
    }
    const window = [...(days.get(day) || []), r].slice(-3)
    days.set(day, window)
    if (window.length === 3 && window.every(t =>
      (t.attempt_purpose === null || (t.completed === true && t.independent === true)) &&
      t.assistance_used !== true && t.hint_used_any !== true && t.fewer_options_used !== true &&
      Number(t.correct_answers) === Number(t.total_questions)) &&
      window.reduce((sum,t) => sum + Number(t.fluency_rate), 0) / 3 >= OPTIONS_FLUENCY_AIM) return r.completed_at
  }
  return null
}
