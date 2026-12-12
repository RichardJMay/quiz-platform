import test from 'node:test'
import assert from 'node:assert/strict'
import { chartWindow, calendarDay, dayDate, londonToday, showTrend, firstAimDate, optionsTimingAccess, optionsAimDate } from '../src/lib/daily-progress.ts'
const first = '2026-01-01'
test('early charts span exactly 90 dates and do not stretch five days across the page', () => {
  const w = chartWindow(first, '2026-01-05')
  assert.equal(dayDate(w.start), first)
  assert.equal(w.end - w.start + 1, 90)
  assert.equal(dayDate(w.end), '2026-03-31')
})
test('the 91st date advances the chart by one day; later charts follow today', () => {
  const w = chartWindow(first, '2026-04-01')
  assert.equal(dayDate(w.start), '2026-01-02')
  assert.equal(dayDate(w.end), '2026-04-01')
  assert.equal(chartWindow(first, '2026-12-01').end, calendarDay('2026-12-01'))
})
test('calendar spacing is stable across daylight saving', () => {
  assert.equal(calendarDay('2026-03-30') - calendarDay('2026-03-29'), 1)
  assert.equal(londonToday(new Date('2026-03-29T23:30:00Z')), '2026-03-30')
})
test('model display starts at five distinct days, not five same-day repetitions', () => {
  for (const n of [0, 1, 2, 4]) assert.equal(showTrend(n), false)
  assert.equal(showTrend(5), true)
})
test('options access opens after baseline but does not require term mastery', () => {
  assert.equal(optionsTimingAccess(false, false), false)
  assert.equal(optionsTimingAccess(true, false), true)
  assert.equal(optionsTimingAccess(false, true), true)
})
const row = (overrides = {}) => ({ completed_at: '2026-10-01T10:00:00Z', attempt_purpose: 'fluency_probe',
  completed: true, independent: true, assistance_used: false, hint_used_any: false, fewer_options_used: false,
  total_questions: 15, correct_answers: 15, fluency_rate: 16, ...overrides })
test('aim evidence requires an independent perfect daily probe; rates and accuracy cannot come from different runs', () => {
  assert.equal(firstAimDate([row()], 15), '2026-10-01T10:00:00Z')
  for (const change of [{ correct_answers: 14 }, { completed: false }, { independent: null },
    { assistance_used: true }, { hint_used_any: true }, { fewer_options_used: true },
    { attempt_purpose: 'fluency_practice' }, { attempt_purpose: 'accuracy_probe' }, { fluency_rate: 14 }]) {
    assert.equal(firstAimDate([row(change)], 15), null)
  }
  assert.equal(firstAimDate([row({correct_answers: 14}), row({fluency_rate: 10})], 15), null)
})
test('qualifying evidence is chronological and invalid rates cannot establish mastery', () => {
  assert.equal(firstAimDate([row({completed_at:'2026-10-02T10:00:00Z'}), row()], 15), row().completed_at)
  assert.equal(firstAimDate([row({fluency_rate: Infinity})], 15), null)
})

const run = (n, overrides = {}) => row({id: `run-${n}`, session_id: `session-${n}`, learner_local_date:'2026-10-01', completed_at:`2026-10-01T10:${String(n).padStart(2,'0')}:00Z`, attempt_purpose:n === 0 ? 'fluency_probe' : 'fluency_practice', total_time_minutes:1, ...overrides})
test('options first probe qualifies at exactly 14, but a later single fast run cannot replace a failed probe', () => {
 assert.equal(optionsAimDate([run(0,{fluency_rate:14})]),run(0).completed_at)
 assert.equal(optionsAimDate([run(0,{fluency_rate:13.9}),run(1,{fluency_rate:20})]),null)
})
test('a same-day rolling average can earn access after a failed probe, even if its final rate is below 14', () => {
 const rows=[run(0,{correct_answers:14}),run(1,{fluency_rate:15}),run(2,{fluency_rate:14}),run(3,{fluency_rate:13})]
 assert.equal(optionsAimDate(rows),run(3).completed_at)
 assert.equal(optionsAimDate([...rows,run(4,{correct_answers:0})]),run(3).completed_at)
})
test('each run must be independent and perfect; supported or erroneous runs cannot be skipped', () => {
 for(const change of [{correct_answers:14},{assistance_used:true},{independent:false},{hint_used_any:true},{fewer_options_used:true}]) {
  const rows=[run(0,{correct_answers:0}),run(1,{fluency_rate:20}),run(2,change),run(3,{fluency_rate:20})]
  assert.equal(optionsAimDate(rows),null)
  assert.equal(optionsAimDate([...rows,run(4),run(5)]),run(5).completed_at)
 }
})
test('windows do not cross days or count a duplicated session twice', () => {
 assert.equal(optionsAimDate([run(0,{correct_answers:0}),run(1),run(2),run(3,{learner_local_date:'2026-10-02'})]),null)
 assert.equal(optionsAimDate([run(0,{correct_answers:0}),run(1),run(2,{session_id:'session-1'}),run(3)]),null)
})
test('baseline and invalid/incomplete runs cannot meet the timing criterion', () => {
 for(const change of [{attempt_purpose:'accuracy_probe'},{completed:false},{total_time_minutes:0},{total_time_minutes:31},{fluency_rate:Infinity}])
  assert.equal(optionsAimDate([run(0,change)]),null)
})
