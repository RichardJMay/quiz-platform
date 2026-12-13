import { integratedLessonsEnabled } from '../../../server/bitesize-access'
import { notFound } from 'next/navigation'
import { bitesizeModule } from '../../../lib/bitesize'
import Lesson from './Lesson'

type Props = {params:Promise<{topic:string}>}

async function resolveTopic({params}:Props) {
  const entry=bitesizeModule((await params).topic)
  if (!integratedLessonsEnabled() || !entry?.integrated) notFound()
  return entry
}

export async function generateMetadata(props:Props) {
  return {title:(await resolveTopic(props)).name}
}

export default async function ModulePage(props:Props) {
  return <Lesson topic={await resolveTopic(props)} />
}
