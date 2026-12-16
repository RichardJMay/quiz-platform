'use client'

import { useAuth } from '@/contexts/AuthContext'
import Link from 'next/link'
import { useMarginalPack } from '@/lib/useMarginalPack'
import { PracticeFrame } from '@/components/PracticeFrame'
import MarginalSession from '@/components/MarginalSession'

export default function MarginalStage({quizId,back}:{quizId:string;back:string}) {
  const { user } = useAuth()
  const { pack,loading,failed } = useMarginalPack(quizId)
  if (!pack) return <PracticeFrame title="Fluency" stage="Marginal differences" back={back}>
    <section className="pv-result" role="status">
      <h1>{loading ? 'Checking this pack…' : failed ? 'Unable to check this pack.' : 'This set is unavailable.'}</h1>
      {failed && <button className="pv-main" onClick={() => window.location.reload()}>Retry</button>}
      {!loading && <Link className="pv-main" href={back}>Back to pack map</Link>}
    </section>
  </PracticeFrame>
  return <MarginalSession key={quizId+':'+user?.id} quizId={quizId} title={pack.pack_title} count={Number(pack.question_count)} back={back}/>
}
