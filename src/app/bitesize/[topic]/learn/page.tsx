import { integratedLessonsEnabled } from '../../../../server/bitesize-access'
import { notFound } from 'next/navigation'
import { bitesizeModule, freeLesson } from '../../../../lib/bitesize'
import Lesson from '../Lesson'

type Props = {params:Promise<{topic:string}>}

async function resolveTopic({params}:Props) {
  const entry=bitesizeModule((await params).topic)
  if (!entry?.integrated || (!freeLesson(entry) && !integratedLessonsEnabled())) notFound()
  return entry
}

export async function generateMetadata(props:Props) {
  return {title:(await resolveTopic(props)).name,robots:{index:false,follow:false}}
}

export default async function ModulePage(props:Props) {
  return <Lesson topic={await resolveTopic(props)} />
}
