'use client'

import { useId } from 'react'
import { calendarDay, chartWindow, dayDate, CHART_MIN_RATE, CHART_MAX_RATE } from '../../lib/daily-progress'
import { ptPlotRate, type TypedTimingPoint } from '../../lib/typed-fluency'

const labelDate = (value: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(value + 'T12:00:00Z'))

export default function TypedFluencyChart({ points, aim }: { points: readonly TypedTimingPoint[]; aim: number }) {
  const clipId = 'typed-pt-' + useId().replace(/:/g, '')
  if (!points.length) return null
  const width = 920, height = 470
  const margin = { top: 28, right: 32, bottom: 80, left: 75 }
  const plotWidth = width - margin.left - margin.right, plotHeight = height - margin.top - margin.bottom
  const window = chartWindow(points[0].date)
  const x = (date: string) => margin.left + (calendarDay(date) - window.start) / 89 * plotWidth
  const y = (rate: number) => margin.top + plotHeight * (1 - Math.log10(Math.min(CHART_MAX_RATE, Math.max(CHART_MIN_RATE, rate)) / CHART_MIN_RATE) / Math.log10(CHART_MAX_RATE / CHART_MIN_RATE))
  const underY = margin.top + plotHeight + 18
  const pointY = (count: number, minutes: number) => ptPlotRate(count, minutes) < CHART_MIN_RATE ? underY : y(ptPlotRate(count, minutes))
  const visible = points.filter(point => calendarDay(point.date) >= window.start && calendarDay(point.date) <= window.end)
  const ticks: number[] = []
  for (let decade = CHART_MIN_RATE; decade <= CHART_MAX_RATE; decade *= 10)
    for (const factor of [1, 2, 5]) if (decade * factor <= CHART_MAX_RATE) ticks.push(decade * factor)
  ticks.push(CHART_MAX_RATE)
  // Connect consecutive observed daily probes only, never manufacture a point
  // or connect across an unobserved day or a change in observation format.
  const daily = visible.filter(point => point.dailyProbe)
  const links = daily.slice(1).filter((point, i) => calendarDay(point.date) - calendarDay(daily[i].date) === 1)
  const previous = new Map(daily.slice(1).map((point, i) => [point.id, daily[i]]))
  return <div className="bl-trajectory-scroll" tabIndex={0} aria-label="Scrollable typed daily chart">
    <svg viewBox={`0 0 ${width} ${height}`} className="bl-trajectory-chart" role="img"
      aria-label="Observed typed correct and error responses per minute, with counting-time bars and no fitted model">
      <defs><clipPath id={clipId}><rect x={margin.left - 7} y={margin.top - 7} width={plotWidth + 14} height={plotHeight + 33} /></clipPath></defs>
      <rect x={margin.left} y={margin.top} width={plotWidth} height={plotHeight} fill="#f4f1df" stroke="#152219" />
      {ticks.map(rate => <g key={rate}>
        <line x1={margin.left} x2={width - margin.right} y1={y(rate)} y2={y(rate)} stroke="#9aaa83" strokeWidth="0.5" />
        <text x={margin.left - 10} y={y(rate) + 4} textAnchor="end" className="bl-chart-tick">{Number(rate.toPrecision(3))}</text>
      </g>)}
      {[0, 14, 28, 42, 56, 70, 89].map(offset => {
        const date = dayDate(window.start + offset)
        return <g key={date}><line x1={x(date)} x2={x(date)} y1={margin.top} y2={margin.top + plotHeight} stroke="#9aaa83" strokeWidth="0.5" />
          <text x={x(date)} y={height - 31} textAnchor="middle" className="bl-chart-tick">{labelDate(date)}</text></g>
      })}
      <line x1={margin.left} x2={width - margin.right} y1={y(aim)} y2={y(aim)} className="bl-aim-line" />
      <text x={width - margin.right - 5} y={y(aim) - 8} textAnchor="end" className="bl-aim-label">Corrects aim {aim}/min</text>
      <g clipPath={`url(#${clipId})`}>
        {links.map(point => {
          const prev = previous.get(point.id)!
          return <g key={'link-' + point.id}>
            {point.corrects > 0 && prev.corrects > 0 && <line x1={x(prev.date)} x2={x(point.date)} y1={y(prev.correctRate)} y2={y(point.correctRate)} stroke="#152219" strokeWidth="1.2" />}
            {point.errors > 0 && prev.errors > 0 && <line x1={x(prev.date)} x2={x(point.date)} y1={y(prev.errorRate)} y2={y(point.errorRate)} stroke="#775333" strokeWidth="1.2" />}
          </g>
        })}
        {visible.slice().sort((a, b) => Number(a.dailyProbe) - Number(b.dailyProbe)).map(point => {
          const cx = x(point.date), cy = pointY(point.corrects, point.minutes), ey = pointY(point.errors, point.minutes)
          const floorY = point.recordFloor < CHART_MIN_RATE ? underY - 8 : y(point.recordFloor)
          const opacity = point.dailyProbe ? 1 : point.independent ? 0.4 : 0.25
          const radius = point.dailyProbe ? 4.5 : 3
          return <g key={point.id} opacity={opacity}>
            <title>{`${labelDate(point.date)} · ${point.correctRate.toFixed(2)} correct/min · ${point.errorRate.toFixed(2)} errors/min · ${point.minutes.toFixed(2)} minutes · ${point.dailyProbe ? 'Daily probe' : point.independent ? 'Later independent practice' : 'Supported or unclassified practice'}`}</title>
            <line x1={cx - 7} x2={cx + 7} y1={floorY} y2={floorY} stroke="#152219" strokeWidth="1.8" />
            <circle cx={cx} cy={cy} r={radius} fill={point.independent ? '#152219' : '#f4f1df'} stroke="#152219" />
            {point.corrects === 0 && <text x={cx + 7} y={cy + 4} fontSize="11" fill="#152219">0</text>}
            {point.errors === 0 && <text x={cx + 7} y={ey + 4} fontSize="11" fill="#775333">0</text>}
            <path d={`M${cx - radius},${ey - radius}l${radius * 2},${radius * 2}m0,${-radius * 2}l${-radius * 2},${radius * 2}`} fill="none" stroke="#775333" strokeWidth="1.7" />
          </g>
        })}
      </g>
      <text x={margin.left - 10} y={underY + 4} textAnchor="end" className="bl-chart-tick">Below scale</text>
      <text x={margin.left + plotWidth / 2} y={height - 8} textAnchor="middle" className="bl-chart-axis">Calendar day</text>
      <text x="20" y={margin.top + plotHeight / 2} textAnchor="middle" transform={`rotate(-90 20 ${margin.top + plotHeight / 2})`} className="bl-chart-axis">Responses/min · ratio scale</text>
    </svg>
  </div>
}
