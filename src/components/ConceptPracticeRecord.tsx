'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'

type PracticeRow = { id: string; item_ids: string[]; correct_answers: number; completed_at: string }
type PracticeRecord = { userId: string; quizId: string; unlocked: boolean; active: boolean; rows: PracticeRow[] }

export default function ConceptPracticeRecord({ quizId }: { quizId: string }) {
  const { user } = useAuth()
  const [record, setRecord] = useState<PracticeRecord | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    setRecord(null); setFailed(false)
    if (!user) return
    const load = async () => {
      const { data: unlocked, error: accessError } = await supabase.rpc('context_practice_access', { p_quiz_id: quizId })
      if (accessError) throw accessError
      const { data: rows, error: historyError } = await supabase.from('concept_practice_sessions')
        .select('id, item_ids, correct_answers, completed_at').eq('user_id', user.id).eq('quiz_id', quizId)
        .eq('status', 'completed').order('completed_at', { ascending: false }).order('id').limit(20)
      if (historyError) throw historyError
      const { data: open, error: openError } = await supabase.from('concept_practice_sessions').select('id')
        .eq('user_id', user.id).eq('quiz_id', quizId).eq('status', 'in_progress').limit(1)
      if (openError) throw openError
      if (active) setRecord({ userId: user.id, quizId, unlocked: unlocked === true, active: Boolean(open?.length), rows: (rows || []) as PracticeRow[] })
    }
    void load().catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [quizId, user?.id])
  const current = record?.userId === user?.id && record?.quizId === quizId ? record : null
  return <section className="bl-history-panel bl-context-history" aria-label="Examples and nonexamples record">
    <div className="bl-panel-heading"><div><p className="bl-kicker">Further generalisation</p><h2>Examples and nonexamples.</h2></div>
      {current?.unlocked && <Link className="bl-button" href={`/quiz?id=${quizId}&stage=concept`}>{current.active ? 'Continue practice' : 'Start practice'} →</Link>}
    </div>
    {failed ? <p role="alert">Could not load the practice record. Reload the page to try again.</p>
      : !current ? <p role="status">Checking your practice record…</p>
        : !current.unlocked ? <div className="bl-fluency-locked"><p>Complete one Choose the term sprint at 14 or more correct per minute with no errors or help. A retry counts too.</p></div>
          : <><p className="bl-chart-note">Untimed scenario discrimination, recorded separately from definition fluency. These scores do not change your sprint rates or term readiness.</p>
            {current.rows.length ? <><p className="bl-chart-note">Latest {current.rows.length} completed practice set{current.rows.length === 1 ? '' : 's'}.</p>
              <div className="bl-history-scroll"><table><thead><tr><th>Date</th><th>Correct</th><th>Accuracy</th></tr></thead>
                <tbody>{current.rows.map(row => <tr key={row.id}><td>{new Date(row.completed_at).toLocaleString()}</td>
                  <td>{row.correct_answers}/{row.item_ids.length}</td><td>{(100 * row.correct_answers / row.item_ids.length).toFixed(0)}%</td></tr>)}</tbody>
              </table></div></> : <p>No completed example/nonexample sets yet. Your first set will appear here.</p>}
            {current.active && <p className="bl-chart-note">You have a practice set in progress. Your saved answers are ready to resume.</p>}
          </>}
  </section>
}
