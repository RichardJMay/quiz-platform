import Link from 'next/link'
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
  const rows = terms.map(term => {
    const item = evidence.get(term.id)
    const status = readinessStatus(certified.has(term.id), item?.sessions.size ?? 0, item?.latestCorrect ?? null)
    return { ...term, status }
  })
  const ready = rows.filter(row => row.status.color === 'green').length
  const baseline = sessions.find(s=>s.kind==='baseline' && s.status==='completed')
  const groups = [
    {color:'red', path:'M6 6Q12 11 18 18M18 6Q11 12 6 18'},
    {color:'amber', path:'M19 9A7 7 0 1 0 19 15M19 4L19 10L13 9'},
    {color:'green', path:'M4 12L9 17Q14 10 20 5'},
  ].map(group=>({...group,items:rows.filter(row=>row.status.color===group.color)}))
  if (!rows.length) return null
  return <details className="pr-readiness">
    <summary>
      <span className="pr-ready-heading">
        <span>Term readiness</span>
        <span className="pr-ready-count">{ready} of {rows.length} ready</span>
        <span className="pr-ready-track" aria-hidden="true">
          {groups.map(({color,items})=>items.length>0 &&
            <span key={color} className={'pr-ready-'+color} style={{flexGrow:items.length}}/>)}
        </span>
      </span>
    </summary>
    <p>Answer a term correctly without help in two completed sessions. Your latest independent answer must also be correct.</p>
    {groups.map(group=>{
      const items=group.items
      if (!items.length) return null
      return <section className={'pr-ready-group pr-ready-'+group.color} key={group.color}>
        <h3>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M12 1.5C26 1 26 23 12 22.5C-2 23 -2 2 12 1.5Z" fill="currentColor" opacity=".14"/>
            <path d={group.path} stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          {items[0].status.label}
          <span>{items.length}</span>
        </h3>
        <ul>{items.map(term=><li key={term.id}>
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d={group.path} stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          <span>{term.term_text}</span>
        </li>)}</ul>
      </section>
    })}
    {unlocked && <p>Typing is open. You can still revisit individual terms.</p>}
    {baseline && ready<rows.length &&
      <Link className="pr-review" href={'/quiz?id='+encodeURIComponent(baseline.quiz_id)+'&stage=accuracy'}>Build accuracy <span aria-hidden="true">→</span></Link>}
  </details>
}
