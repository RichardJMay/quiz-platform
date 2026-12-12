import { readinessStatus, termEvidence, type TimingTermEvidence, type AdaptiveSessionRecord, type AdaptiveTrialRecord } from './adaptive-progress'

export type TermRow = { id: string; term_text: string }
export type TermState = { term_id: string; certified_at: string | null }

export function AdaptiveTermProgress({ terms, states, sessions, trials, timings = [], unlocked }: {
  terms: TermRow[]
  states: TermState[]
  sessions: AdaptiveSessionRecord[]
  trials: AdaptiveTrialRecord[]
  timings?: TimingTermEvidence[]
  unlocked: boolean
}) {
  const certified = new Set(states.filter(row => row.certified_at).map(row => row.term_id))
  const completed = new Set(sessions.filter(row => row.status === 'completed').map(row => row.id))
  const evidence = termEvidence(trials, completed, timings, new Map(sessions.filter(s => s.completed_at).map(s => [s.id, s.completed_at!])))
  const ready = terms.filter(row => certified.has(row.id)).length
  return <section className="bl-trajectory-panel bl-term-panel" aria-label="Term readiness">
    <div className="bl-panel-heading"><div>
      <p className="bl-kicker">Term readiness</p><h2>{ready} of {terms.length} terms ready</h2>
    </div></div>
    <p>Each term needs correct answers without help in two completed sessions: baseline, accuracy teaching or options timings. A later incorrect answer means it needs another check. Supported answers still help you practise.</p>
    {unlocked && <p className="bl-term-unlocked">Typed practice is unlocked for this pack. You can still review terms that need another check.</p>}
    <div className="bl-term-list">
      {terms.map(term => {
        const item = evidence.get(term.id)
        const status = readinessStatus(certified.has(term.id), item?.sessions.size ?? 0, item?.latestCorrect ?? null)
        return <div key={term.id} className={`is-${status.color}`}>
          <span>{term.term_text}</span>
          <strong><i aria-hidden="true" className="bl-readiness-light" />{status.label}</strong>
        </div>
      })}
    </div>
    <p className="bl-chart-note">Red: needs practice. Amber: another independent check needed. Green: ready. Only completed sessions contribute; helped answers do not certify a term.</p>
  </section>
}
