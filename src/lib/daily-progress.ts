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

type Sprint = Omit<AimTiming, 'completed_at' | 'fluency_rate'> & {
  completed_at: string | null
  fluency_rate: number | null
  terminal_option_condition?: boolean | null
}

// Keep in sync with options_fluency_aim_date. Daily chart selection is separate.
export function meetsSprintAim(row: Sprint, aim = OPTIONS_FLUENCY_AIM): row is Sprint & { completed_at: string } {
  return (row.attempt_purpose === 'fluency_probe' || row.attempt_purpose === 'fluency_practice') &&
    row.completed === true && row.independent === true && row.assistance_used === false &&
    !row.hint_used_any && !row.fewer_options_used && row.terminal_option_condition !== false &&
    Number(row.total_questions) > 0 && Number(row.correct_answers) === Number(row.total_questions) &&
    Number(row.total_time_minutes) > 0 && Number(row.total_time_minutes) <= 30 &&
    Number.isFinite(Number(row.fluency_rate)) && Number(row.fluency_rate) >= aim &&
    !!row.completed_at && Number.isFinite(Date.parse(row.completed_at))
}

export function sprintDate(row: Sprint & { completed_at: string }) {
  return row.learner_local_date || row.completed_day_ldn || londonToday(new Date(row.completed_at))
}

/** Supply a single learner, pack and response mode. Retries count once per date. */
export function aimDays(rows: readonly Sprint[], aim = OPTIONS_FLUENCY_AIM) {
  const days = new Set<string>()
  for (const row of rows) if (meetsSprintAim(row, aim)) days.add(sprintDate(row))
  return Array.from(days).sort()
}
