import { calendarDay, dayDate, meetsSprintAim } from '../../lib/daily-progress'
import { typedTimingPoints, type TypedTimingPoint } from '../../lib/typed-fluency'
import type { ProgressAttempt } from './progress-records'

export type View = 'Attempts' | 'Daily'
export type SprintPoint = TypedTimingPoint & { number: number; met: boolean; mastery: boolean }
export const size = 14

export function sprintPoints(rows: readonly ProgressAttempt[], aim: number, excluded: ReadonlySet<string>): SprintPoint[] {
  const byId = new Map(rows.map(r => [r.id, r]))
  const seen = new Set<string>()
  const earned = new Set<string>()
  return typedTimingPoints(rows, excluded).map((point,i) => {
    const row = byId.get(point.id)!
    const independent = point.independent && row.attempt_purpose !== null && row.terminal_option_condition !== false
    const dailyProbe = independent && !seen.has(point.date)
    if (independent) seen.add(point.date)
    const met = meetsSprintAim(row, aim)
    const mastery = met && earned.size === 1 && !earned.has(point.date)
    if (met) earned.add(point.date)
    return {...point, independent, dailyProbe, number:i+1, met, mastery}
  })
}

// Select the latest fortnight, then remove only the leading empty space.
export function sprintWindow(points: SprintPoint[], view: View, page: number) {
  const daily = view === 'Daily'
  const position = (p:SprintPoint) => daily ? calendarDay(p.date) : p.number
  const sorted = daily ? points.slice().sort((a,b)=>position(a)-position(b)) : points
  const last = sorted.length ? position(sorted[sorted.length-1]) : 1
  const ends = [daily ? last : Math.max(size,last)]
  // Each earlier page ends on the most recent result not already shown.
  for (let i=sorted.length-1;i>=0;i--) {
    const pos=position(sorted[i])
    if (pos<=ends[ends.length-1]-size) ends.push(pos)
  }
  const end=ends[page] ?? ends[0]
  const pagePoints = sorted.filter(p=>position(p)>end-size && position(p)<=end)
  const start = daily && pagePoints.length ? position(pagePoints[0]) : Math.max(1,end-size+1)
  const columns = Array.from({length:size}, (_,i) => ({
    label: start+i>end ? '' : daily ? dayDate(start+i) : String(start+i), points: [] as SprintPoint[],
  }))
  for (const p of pagePoints) columns[position(p)-start].points.push(p)
  return {start,end,columns,older:page+1<ends.length ? page+1 : undefined,newer:page>0 ? page-1 : undefined}
}

/** Split the display only. Every eligible day remains in the model. */
export function practiceSpans(dates: string[]) {
  const spans: {from:number; to:number}[] = []
  for (const day of Array.from(new Set(dates.map(calendarDay))).sort((a,b)=>a-b)) {
    const last = spans.at(-1)
    if (!last || day-last.to>size) spans.push({from:day,to:day})
    else last.to=day
  }
  return spans
}
