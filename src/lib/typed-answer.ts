export type TypedTerm = { id: string; term_text: string }

/** Hyphen/space/case differences do not change a term's identity. */
export function typedAnswerKey(value: string): string {
  return value.normalize('NFKC').toLowerCase().trim()
    .replace(/[\u2010-\u2015\u2212-]/g, ' ')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, '')
}

/** At most one insertion, deletion, substitution or adjacent transposition.
 * Bounded work: a longer answer is rejected before any character comparison. */
export function isOneTypoAway(answer: string, target: string): boolean {
  if (answer === target || Math.abs(answer.length - target.length) > 1) return false
  let i = 0
  while (i < Math.min(answer.length, target.length) && answer[i] === target[i]) i++
  if (answer.length === target.length) {
    if (answer.slice(i + 1) === target.slice(i + 1)) return true
    return i + 1 < answer.length && answer[i] === target[i + 1] && answer[i + 1] === target[i]
      && answer.slice(i + 2) === target.slice(i + 2)
  }
  return answer.length > target.length
    ? answer.slice(i + 1) === target.slice(i)
    : answer.slice(i) === target.slice(i + 1)
}

export function gradeTypedAnswer(answer: string, correctTermId: string, bank: readonly TypedTerm[]) {
  const key = typedAnswerKey(answer)
  const target = bank.find(term => term.id === correctTermId)
  const wrong = { isCorrect: false, matchedTermId: undefined, typoAccepted: false }
  if (!key || !target) return wrong
  const targetKey = typedAnswerKey(target.term_text)
  if (key === targetKey) return { isCorrect: true, matchedTermId: target.id, typoAccepted: false }
  // An exact answer naming another concept always takes priority over fuzziness.
  if (bank.some(term => typedAnswerKey(term.term_text) === key)) return wrong
  // Do not forgive spelling of short terms/abbreviations or numerical details.
  const candidates = bank.filter(term => {
    const candidate = typedAnswerKey(term.term_text)
    return (candidate.match(/[a-z]/g)?.length ?? 0) >= 5
      && (candidate.match(/\d+/g) ?? []).join('|') === (key.match(/\d+/g) ?? []).join('|')
      && isOneTypoAway(key, candidate)
  })
  if (candidates.length !== 1 || candidates[0].id !== target.id) return wrong
  return { isCorrect: true, matchedTermId: target.id, typoAccepted: true }
}
