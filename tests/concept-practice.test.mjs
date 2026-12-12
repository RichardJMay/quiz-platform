import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { stripTypeScriptTypes } from 'node:module'

const source = await readFile(new URL('../src/lib/concept-practice.ts', import.meta.url), 'utf8')
const { readConceptSession, CONCEPT_PILOT_QUIZ_ID } = await import(`data:text/javascript;base64,${Buffer.from(stripTypeScriptTypes(source)).toString('base64')}`)
const fixture = () => ({ session_id: 'session-1', quiz_id: CONCEPT_PILOT_QUIZ_ID, title: 'Schedules', status: 'in_progress', ordinal: 0, total: 11, correct_answers: 0, answered: false, feedback: null, question: { id: 'question-1', term: 'Fixed Ratio', stem: 'Which example fits?', options: ['a', 'b', 'c', 'd'].map(option_id => ({ option_id, text: `Scenario ${option_id}` })) } })

test('accepts a resumed question without revealing feedback', () => {
  const s = fixture(); s.ordinal = 5; s.correct_answers = 3
  assert.equal(readConceptSession(s, CONCEPT_PILOT_QUIZ_ID), s)
})
test('rejects a response from another pack', () => {
  assert.throws(() => readConceptSession(fixture(), 'another-pack'))
})
test('rejects duplicate choices and missing scenarios', () => {
  const s = fixture(); s.question.options[1].option_id = 'a'
  assert.throws(() => readConceptSession(s, CONCEPT_PILOT_QUIZ_ID))
  const t = fixture(); t.question.options.pop()
  assert.throws(() => readConceptSession(t, CONCEPT_PILOT_QUIZ_ID))
})
test('rejects completion without an answer and feedback for an absent option', () => {
  const s = fixture(); s.status = 'completed'
  assert.throws(() => readConceptSession(s, CONCEPT_PILOT_QUIZ_ID))
  const t = fixture(); t.answered = true; t.feedback = { selected_option_id: 'z', correct_option_id: 'a', is_correct: false, selected_feedback: 'Try again', correct_text: 'Scenario a', correct_feedback: 'Explanation' }
  assert.throws(() => readConceptSession(t, CONCEPT_PILOT_QUIZ_ID))
})
test('accepts the saved final answer and explanation', () => {
  const s = fixture(); s.ordinal = 10; s.correct_answers = 8; s.status = 'completed'; s.answered = true
  s.feedback = { selected_option_id: 'a', correct_option_id: 'a', is_correct: true, selected_feedback: 'Explanation', correct_text: 'Scenario a', correct_feedback: 'Explanation' }
  assert.equal(readConceptSession(s, CONCEPT_PILOT_QUIZ_ID).correct_answers, 8)
})
