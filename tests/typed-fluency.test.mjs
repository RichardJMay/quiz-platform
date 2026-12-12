import test from 'node:test'
import assert from 'node:assert/strict'
import { typedTimingPoints, ptPlotRate } from '../src/lib/typed-fluency.ts'
const row = { id: 'a', quiz_id: 'pack', total_questions: 12, correct_answers: 10,
  total_time_minutes: 2, fluency_rate: 99, completed_at: '2026-10-04T10:00:00Z',
  completed: true, independent: true, assistance_used: false, hint_used_any: false,
  fewer_options_used: false, learner_local_date: null, completed_day_ldn: null, attempt_purpose: 'fluency_probe' }
test('corrects and errors use observed counts and the same duration, not the stored rate', () => {
  const [point] = typedTimingPoints([row])
  assert.equal(point.correctRate, 5)
  assert.equal(point.errorRate, 1)
  assert.equal(point.recordFloor, 0.5)
})
test('zero placement is below the counting-time floor without altering recorded zero rate', () => {
  const [point] = typedTimingPoints([{ ...row, correct_answers: 12 }])
  assert.equal(point.errors, 0)
  assert.equal(point.errorRate, 0)
  assert.ok(ptPlotRate(0, point.minutes) < point.recordFloor)
  assert.equal(ptPlotRate(2, 2), 1)
})
test('same-day repeated, supported and unclassified runs remain raw but not new daily probes', () => {
  const points = typedTimingPoints([
    row, { ...row, id: 'b', completed_at: '2026-10-04T11:00:00Z' },
    { ...row, id: 'help', hint_used_any: true, completed_at: '2026-10-05T10:00:00Z' },
    { ...row, id: 'practice', attempt_purpose: 'fluency_practice', completed_at: '2026-10-05T11:00:00Z' },
    { ...row, id: 'legacy', independent: null, attempt_purpose: null, completed_at: '2026-10-06T10:00:00Z' },
  ])
  assert.equal(points.length, 5)
  assert.deepEqual(points.map(p => p.dailyProbe), [true, false, false, false, false])
  assert.equal(points[2].independent, false)
})
test('bad durations/counts, incomplete sessions, accuracy sets and excluded records are rejected', () => {
  const rows = [row, { ...row, id: 'incomplete', completed: false }, { ...row, id: 'zero', total_time_minutes: 0 },
    { ...row, id: 'nan', total_time_minutes: NaN }, { ...row, id: 'badcount', correct_answers: 13 },
    { ...row, id: 'accuracy', attempt_purpose: 'accuracy_probe' }, { ...row, id: 'baddate', completed_at: 'bad' }]
  assert.equal(typedTimingPoints(rows).length, 1)
  assert.equal(typedTimingPoints(rows, new Set(['a'])).length, 0)
})
test('valid local dates are retained and fallback uses London calendar day', () => {
  assert.equal(typedTimingPoints([{ ...row, learner_local_date: '2026-10-03' }])[0].date, '2026-10-03')
  assert.equal(typedTimingPoints([{ ...row, learner_local_date: '2026-02-30', completed_at: '2026-07-01T23:30:00Z' }])[0].date, '2026-07-02')
})
