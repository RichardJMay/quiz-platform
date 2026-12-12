import test from 'node:test'
import assert from 'node:assert/strict'
import { gradeTypedAnswer, isOneTypoAway, typedAnswerKey } from '../src/lib/typed-answer.ts'
const bank = [
  { id: 'p', term_text: 'Positive Reinforcement' }, { id: 'n', term_text: 'Negative Reinforcement' },
  { id: 'm', term_text: 'Mand' }, { id: 'i', term_text: 'Intraverbal' },
  { id: 'u', term_text: 'Unconditioned Reinforcer' }, { id: 'c', term_text: 'Conditioned Reinforcer' },
]
test('spaces, case and Unicode hyphens preserve canonical identity', () => {
  for (const value of ['positive reinforcement', 'POSITIVE-REINFORCEMENT', 'positive–reinforcement', ' positive   reinforcement ', 'positivereinforcement'])
    assert.equal(gradeTypedAnswer(value, 'p', bank).isCorrect, true)
  assert.equal(typedAnswerKey('Ｆｉｘｅｄ—Ｒａｔｉｏ'), 'fixedratio')
})
test('one substitution, omission, insertion or transposition is accepted', () => {
  for (const value of ['Positive Reinforcemant', 'Positive Reinforcemnt', 'Positive Reinforcemennt', 'Positive Reifnorcement']) {
    const result = gradeTypedAnswer(value, 'p', bank)
    assert.equal(result.isCorrect, true, value)
    assert.equal(result.matchedTermId, 'p')
    assert.equal(result.typoAccepted, true)
  }
})
test('another concept, missing modifier and several typos remain incorrect', () => {
  for (const value of ['Negative Reinforcement', 'Reinforcement', 'Positve Reinforcemnt', 'Conditioned Reinforcer'])
    assert.equal(gradeTypedAnswer(value, value === 'Conditioned Reinforcer' ? 'u' : 'p', bank).isCorrect, false)
})
test('short terms and empty answers require an exact match', () => {
  assert.equal(gradeTypedAnswer('Mnad', 'm', bank).isCorrect, false)
  assert.equal(gradeTypedAnswer('mand', 'm', bank).isCorrect, true)
  for (const value of ['', '  ', '---']) assert.equal(gradeTypedAnswer(value, 'p', bank).isCorrect, false)
})
test('an exact alternative or equally close alternative defeats fuzzy matching', () => {
  const pair = [{ id: 'a', term_text: 'Rates' }, { id: 'b', term_text: 'Races' }]
  assert.equal(gradeTypedAnswer('Races', 'a', pair).isCorrect, false)
  assert.equal(gradeTypedAnswer('Rapes', 'a', pair).isCorrect, false)
  assert.equal(gradeTypedAnswer('Rates', 'a', pair).isCorrect, true)
})
test('numerical details and more than one edit are not forgiven', () => {
  const pair = [{ id: 'a', term_text: 'Schedule 10' }]
  assert.equal(gradeTypedAnswer('Schedule 11', 'a', pair).isCorrect, false)
  assert.equal(gradeTypedAnswer('Scheduel 10', 'a', pair).isCorrect, true)
  assert.equal(isOneTypoAway('a'.repeat(100000), 'intraverbal'), false)
  assert.equal(isOneTypoAway('abc', 'abc'), false)
})
