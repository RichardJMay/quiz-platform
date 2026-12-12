export const CONCEPT_PILOT_QUIZ_ID = 'baba7b0f-8c17-4b94-b9cf-6846040debc3'

export type ConceptOption = { option_id: string; text: string }
export type ConceptFeedback = {
  selected_option_id: string; is_correct: boolean; selected_feedback: string;
  correct_option_id: string; correct_text: string; correct_feedback: string;
}
export type ConceptSession = {
  session_id: string; quiz_id: string; title: string;
  status: 'in_progress' | 'completed'; ordinal: number; total: number;
  correct_answers: number; answered: boolean; feedback: ConceptFeedback | null;
  question: { id: string; term: string; stem: string; options: ConceptOption[] };
}

/** Catch malformed or mismatched RPC output before it can replace this pack's UI. */
export function readConceptSession(value: unknown, quizId: string): ConceptSession {
  if (!value || typeof value !== 'object') throw new Error('Practice response is unavailable')
  const s = value as ConceptSession
  if (s.quiz_id !== quizId || typeof s.session_id !== 'string' || !s.session_id ||
      typeof s.title !== 'string' || !['in_progress', 'completed'].includes(s.status) ||
      !Number.isInteger(s.total) || s.total <= 0 || !Number.isInteger(s.ordinal) ||
      s.ordinal < 0 || s.ordinal >= s.total || !Number.isInteger(s.correct_answers) ||
      s.correct_answers < 0 || s.correct_answers > s.ordinal + 1 || typeof s.answered !== 'boolean' ||
      !s.question || typeof s.question.id !== 'string' || typeof s.question.term !== 'string' ||
      typeof s.question.stem !== 'string' || !Array.isArray(s.question.options) || s.question.options.length !== 4 ||
      s.question.options.some(o => !o || typeof o.option_id !== 'string' || !o.option_id || typeof o.text !== 'string' || !o.text.trim()) ||
      new Set(s.question.options.map(o => o.option_id)).size !== 4) {
    throw new Error('Practice response did not match this pack')
  }
  if (s.answered) {
    const f = s.feedback
    const ids = new Set(s.question.options.map(o => o.option_id))
    if (!f || typeof f.is_correct !== 'boolean' || !ids.has(f.selected_option_id) || !ids.has(f.correct_option_id) ||
        typeof f.selected_feedback !== 'string' || typeof f.correct_feedback !== 'string' || typeof f.correct_text !== 'string') {
      throw new Error('Practice feedback is unavailable')
    }
  } else if (s.feedback !== null || s.status === 'completed') {
    throw new Error('Practice response has inconsistent completion data')
  }
  return s
}
