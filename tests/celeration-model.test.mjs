import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { computeCeleration, defaultCelerationConfig, isEligible, isValidTiming, rawOptionsTimings } from '../src/app/progress/celeration-model.ts'

const B = JSON.parse(readFileSync(new URL('../src/app/progress/celeration-display-bundle.json', import.meta.url)))
const learner = 'learner-A', quiz = 'd0364af6-d619-4f73-b2d3-2521b5e5a6ba'
const row = (day, overrides = {}) => ({
  attempt_id: `day-${day}`, learner_id: learner, quiz_id: quiz, response_mode: 'options',
  total_questions: 20, correct_answers: 20, incorrect_answers: 0, total_time_minutes: 2,
  completed_at: new Date(Date.UTC(2026, 8, 1 + day, 9)).toISOString(),
  attempt_purpose: 'fluency_probe', completed: true, independent: true,
  assistance_used: false, hint_used_any: false, fewer_options_used: false, ...overrides,
})
const flat = (n = 15) => Array.from({ length: n }, (_, i) => row(i))
const compute = (rows, bundle = B, cfg = defaultCelerationConfig) =>
  computeCeleration(rows, learner, quiz, bundle, cfg, 'fixed', new Date('2026-10-03T12:00:00Z'))

test('supported, accuracy, unfinished and unclassified records cannot update independent fluency', () => {
  for (const overrides of [
    { assistance_used: true }, { hint_used_any: true }, { fewer_options_used: true },
    { independent: null }, { assistance_used: null }, { completed: false },
    { attempt_purpose: 'accuracy_probe' }, { attempt_purpose: 'context_practice' },
    { attempt_purpose: null }, { response_mode: 'typed' },
  ]) assert.equal(isEligible(row(0, overrides)), false)
  assert.equal(isEligible(row(0, { attempt_purpose: 'fluency_practice' })), true)
})

test('invalid timestamps, fractions, non-finite values, invalid IDs and inconsistent counts are rejected', () => {
  for (const overrides of [
    { completed_at: 'invalid' }, { total_questions: 20.5 }, { correct_answers: Infinity },
    { total_time_minutes: 0 }, { total_time_minutes: 31 }, { incorrect_answers: 1 },
    { attempt_id: '157f465a-957c-46bf-b523-0b56134d5118' },
  ]) assert.equal(isValidTiming(row(0, overrides)), false)
})

test('records are scoped to the learner and pack, not only the pack', () => {
  const own = flat(), other = flat().map(a => ({ ...a, learner_id: 'learner-B', total_time_minutes: .5 }))
  const wrongPack = flat().map(a => ({ ...a, quiz_id: 'other-pack' }))
  assert.deepEqual(compute([...other, ...own, ...wrongPack]), compute(own))
})

test('assisted timings remain raw but have no effect on posterior estimates', () => {
  const supported = row(10, { attempt_id: 'help', total_time_minutes: .75,
    completed_at: '2026-09-11T11:00:00Z', assistance_used: true, independent: false })
  const base = compute(flat()), result = compute([...flat(), supported])
  assert.deepEqual(result.change, base.change)
  assert.deepEqual(result.atLastPractice, base.atLastPractice)
  assert.equal(result.timings.length, 16)
  assert.equal(result.timings.find(t => t.attemptId === 'help').independent, false)
})

test('a timing beyond model support stays visible and does not shift the fitted last date', () => {
  const result = compute([...flat(), row(15, { total_time_minutes: .5 })])
  assert.equal(result.timings.length, 16)
  assert.equal(result.timings.at(-1).correctsPerMinute, 40)
  assert.equal(result.evidence.floorExcludedCount, 1)
  assert.equal(result.atLastPractice.date, '2026-09-15')
  assert.deepEqual(result.change, compute(flat()).change)
})

test('only unsupported timings return no estimate while retaining a raw record', () => {
  const rows = [row(0, { total_time_minutes: .5 })]
  assert.equal(compute(rows), null)
  assert.equal(rawOptionsTimings(rows, learner, quiz).length, 1)
})

test('single-day practice has finite level intervals, no change claim and insufficient evidence', () => {
  const r = compute([row(0)])
  assert.equal(r.change, null)
  assert.equal(r.evidence.status, 'insufficient')
  assert.ok(r.atLastPractice.correctsPerMinute.every(Number.isFinite))
  assert.equal(r.daily[0].errorsPerMinute, 0)
})

test('flat independent history includes no change and matches the supplied reference calculation', () => {
  const r = compute(flat())
  const v = r.change.correctsPerMinute.perWeek
  assert.ok(v[0] < 1 && v[2] > 1)
  assert.ok(Math.abs(v[1] - 1.1722536390) < 1e-6)
  assert.ok(Math.abs(r.atLastPractice.correctsPerMinute[1] - 11.3554415337) < 1e-6)
  assert.equal(r.evidence.quizKnown, false)
})

test('sustained improvement is detected without changing any mastery rule', () => {
  const r = compute(flat().map((a, i) => ({ ...a, total_time_minutes: i < 7 ? 2 : 1 })))
  assert.ok(r.change.correctsPerMinute.perWeek[0] > 1)
  assert.ok(r.atLastPractice.correctsPerMinute[1] > 18)
})

test('all independent repeats contribute to daily counts; first timing markers remain unique', () => {
  const rows = [...flat(3), row(1, { attempt_id: 'repeat', completed_at: '2026-09-02T10:00:00Z', attempt_purpose: 'fluency_practice' })]
  const r = compute(rows)
  assert.equal(r.daily.find(d => d.date === '2026-09-02').nTimings, 2)
  assert.equal(r.timings.filter(d => d.date === '2026-09-02' && d.firstIndependent).length, 1)
})

test('zero-correct records remain visibly zero and yield finite estimated bands', () => {
  const r = compute(flat(4).map(a => ({ ...a, correct_answers: 0, incorrect_answers: 20 })))
  assert.equal(r.daily[0].correctsPerMinute, 0)
  assert.equal(r.timings[0].correctsPerMinute, 0)
  assert.ok(r.trend.every(p => [...p.corrects, ...p.errors].every(Number.isFinite)))
})

test('London calendar days are used around the daylight-saving boundary', () => {
  const rows = [row(0, { completed_at: '2026-03-29T23:30:00Z' }),
    row(1, { completed_at: '2026-03-30T00:30:00Z' })]
  const r = compute(rows)
  assert.equal(r.daily.length, 1)
  assert.equal(r.daily[0].date, '2026-03-30')
})

test('quick bundles, nonpositive covariance and unvalidated recent windows fail safely', () => {
  assert.throws(() => compute(flat(), { ...B, runLabel: 'quick' }))
  const bad = structuredClone(B); bad.unitPrior.Sigma0[0][0] = -1
  assert.throws(() => compute(flat(), bad))
  assert.throws(() => compute(flat(), B, { ...defaultCelerationConfig, window: { type: 'last', days: 28 } }))
})

test('grid boundary failures cannot receive a reassuring evidence label', () => {
  const narrow = { ...B, grid: { n: 101, span: .05 } }
  assert.throws(() => compute(flat(), narrow), /grid boundary/)
})

test('same data and seed are deterministic, even when input order changes', () => {
  assert.deepEqual(compute(flat()), compute(flat().reverse()))
})


test('two consecutive practice days display a provisional weekly change and both trend bands', () => {
  const r = compute([row(0), row(1)])
  assert.equal(r.evidence.status, 'provisional')
  assert.equal(r.evidence.spanDays, 1)
  assert.ok(r.change)
  assert.ok(r.change.correctsPerMinute.perWeek.every(Number.isFinite))
  assert.ok(r.change.errorsPerMinute.perWeek.every(Number.isFinite))
  assert.equal(r.trend.length, 2)
  assert.ok(r.trend.every(p => [...p.corrects, ...p.errors].every(Number.isFinite)))
})

test('multiple independent sessions on one day update levels without a between-day change', () => {
  const r = compute([row(0), row(0, { attempt_id: 'repeat-today', completed_at: '2026-09-01T11:00:00Z' })])
  assert.equal(r.daily[0].nTimings, 2)
  assert.equal(r.change, null)
  assert.equal(r.trend.length, 1)
  assert.ok(r.atLastPractice.correctsPerMinute.every(Number.isFinite))
  assert.ok(r.atLastPractice.errorsPerMinute.every(Number.isFinite))
})
