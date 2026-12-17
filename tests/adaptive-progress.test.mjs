import test from 'node:test'
import assert from 'node:assert/strict'
import { register } from 'node:module'
import { adaptiveAccuracyAttempts, cumulativeWithAdaptive, termEvidence, readinessStatus } from '../src/app/progress/adaptive-progress.ts'

register('./resolve-typescript.mjs', import.meta.url)
const { cumulativeRecord } = await import('../src/app/progress/progress-records.ts')


const sessions = [
  { id: 'baseline', quiz_id: 'pack', kind: 'baseline', status: 'completed', completed_at: '2026-09-28T10:00:00Z', quizzes: null },
  { id: 'teaching', quiz_id: 'pack', kind: 'teaching', status: 'completed', completed_at: '2026-09-29T10:00:00Z', quizzes: null },
  { id: 'open', quiz_id: 'pack', kind: 'teaching', status: 'in_progress', completed_at: null, quizzes: null },
]
const response = (session_id, trial_type, is_correct, support_level = 0) => ({
  session_id, term_id: 'term', trial_type, is_correct, support_level,
  is_standard_format: support_level === 0,
  answered_at: session_id === 'baseline' ? '2026-09-28T09:00:00Z' : '2026-09-29T09:00:00Z',
})

test('adaptive graph uses completed scored sets and marks help', () => {
  const points = adaptiveAccuracyAttempts(sessions, [
    response('baseline', 'baseline', true),
    response('teaching', 'study', null),
    response('teaching', 'teach', false, 2),
    response('open', 'check', true),
  ])
  assert.equal(points.length, 2)
  assert.deepEqual(points.map(row => row.accuracy_percentage), [100, 0])
  assert.deepEqual(points.map(row => row.hint_used_any), [false, true])
  assert.equal(points[1].total_questions, 1)
})

test('term evidence requires completed independent checks in distinct sessions', () => {
  const evidence = termEvidence([
    response('baseline', 'baseline', true), response('baseline', 'check', true),
    response('teaching', 'teach', true, 1), response('open', 'check', true),
    response('teaching', 'check', false),
  ], new Set(['baseline', 'teaching']))
  assert.equal(evidence.get('term').sessions.size, 1)
  assert.equal(evidence.get('term').latestCorrect, false)
})

test('cumulative sets increase and only pack unlock counts adaptive mastery', () => {
  const points = cumulativeWithAdaptive([], sessions, [
    { quiz_id: 'pack', fluency_unlocked_at: '2026-09-29T11:00:00Z' },
  ], new Set())
  assert.deepEqual(points.map(row => [row.completed, row.accuracyMastered]), [[1, 0], [2, 1]])
  assert.deepEqual(cumulativeWithAdaptive([], sessions, [], new Set()).map(row => row.accuracyMastered), [0, 0])
})

test('timings combine with baseline; repeats and help do not add a second session', () => {
  const timing = { attempt_id: 'run', quiz_id: 'pack', term_id: 'term', ordinal: 0,
    independent: true, is_correct: true, completed_at: '2026-10-04T10:00:00Z' }
  const checks = [response('baseline', 'baseline', true)]
  const evidence = termEvidence(checks, new Set(['baseline']), [timing, timing,
    { ...timing, attempt_id: 'supported', independent: false }]).get('term')
  assert.equal(evidence.sessions.size, 2)
  assert.equal(evidence.latestCorrect, true)
})

test('a later independent timing error overrides historical successes', () => {
  const t = { quiz_id: 'pack', term_id: 'term', ordinal: 0, independent: true }
  const result = termEvidence([], new Set(), [
    { ...t, attempt_id: 'a', is_correct: true, completed_at: '2026-10-04T10:00:00Z' },
    { ...t, attempt_id: 'b', is_correct: true, completed_at: '2026-10-04T10:10:00Z' },
    { ...t, attempt_id: 'c', is_correct: false, completed_at: '2026-10-04T10:20:00Z' },
  ]).get('term')
  assert.equal(result.sessions.size, 2)
  assert.equal(result.latestCorrect, false)
})

test('completed-session order wins when teaching was paused across a timing', () => {
  const t = { attempt_id: 'timing', quiz_id: 'pack', term_id: 'term', ordinal: 0,
    independent: true, is_correct: true, completed_at: '2026-09-29T09:30:00Z' }
  const rows = [response('teaching', 'check', false)]
  const result = termEvidence(rows, new Set(['teaching']), [t],
    new Map([['teaching', '2026-09-29T10:00:00Z']])).get('term')
  assert.equal(result.latestCorrect, false)
})

test('a sole remaining option can count; distinct timings can occur on one day', () => {
  const t = { quiz_id: 'pack', term_id: 'term', ordinal: 18, independent: true,
    is_correct: true, option_count: 1 }
  const result = termEvidence([], new Set(), [
    { ...t, attempt_id: 'a', completed_at: '2026-10-04T10:00:00Z' },
    { ...t, attempt_id: 'b', completed_at: '2026-10-04T10:10:00Z' },
  ]).get('term')
  assert.equal(result.sessions.size, 2)
  assert.equal(result.latestCorrect, true)
})


test('traffic lights have words and a latest error takes priority', () => {
  assert.deepEqual(readinessStatus(false, 0, null), { color: 'red', label: 'Needs practice' })
  assert.deepEqual(readinessStatus(false, 1, true), { color: 'amber', label: 'Check again' })
  assert.deepEqual(readinessStatus(true, 2, true), { color: 'green', label: 'Ready' })
  assert.equal(readinessStatus(true, 2, false).color, 'red')
})

test('mastery counts once per pack on the second distinct day, independent of readiness', () => {
 const rows = ['01','01','04','08'].map((day,i) => ({
   id:String(i),quiz_id:'pack',completed_at:'2026-10-'+day+'T10:00:00Z',learner_local_date:'2026-10-'+day,
   attempt_purpose:'fluency_practice',completed:true,independent:true,assistance_used:false,
   total_questions:14,correct_answers:14,total_time_minutes:1,fluency_rate:14,quizzes:{response_mode:'options'}
 }))
 const typed = rows.map(r=>({...r,id:'t'+r.id,quiz_id:'typed',quizzes:{response_mode:'typed'}}))
 const record = cumulativeRecord([...rows,...typed].reverse())
 assert.deepEqual(record.map(p=>p.fluencyMastered),[0,1,1])
 assert.equal(cumulativeRecord(typed).at(-1).fluencyMastered,0)
 const unlocks=[{quiz_id:'pack',fluency_unlocked_at:'2026-09-30T10:00:00Z'}]
 assert.equal(cumulativeWithAdaptive(record,[],unlocks,new Set()).at(-1).fluencyMastered,1)
})
