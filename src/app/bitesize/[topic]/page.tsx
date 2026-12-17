import Image from 'next/image'
import { notFound, redirect } from 'next/navigation'
import { integratedLessonsEnabled } from '../../../server/bitesize-access'
import { bitesizeModule, bitesizeModules, freeLesson } from '../../../lib/bitesize'
import { moduleOverview } from '../../../lib/bitesize-overviews'
import { pageMeta } from '../../../lib/site-seo'
import { betaMode } from '../../../lib/beta'
import LearningHome from '../../LearningHome'
import s from './overview.module.css'

type Props = {params:Promise<{topic:string}>}

export async function generateMetadata({params}:Props) {
  const topic=bitesizeModule((await params).topic)
  const info=topic && freeLesson(topic) && moduleOverview(topic.id)
  if (!topic || !info) return {robots:{index:false}}
  return pageMeta('/bitesize/'+topic.id,info.title+' | BehaviorLingo',info.description,
    '/bl-bitesize/'+topic.id+'.webp',info.alt)
}

export default async function ModulePage({params}:Props) {
  const topic=bitesizeModule((await params).topic)
  if (!topic?.integrated || (!freeLesson(topic) && !integratedLessonsEnabled())) notFound()
  const learn='/bitesize/'+topic.id+'/learn'
  const info=moduleOverview(topic.id)
  if (!info || !freeLesson(topic)) redirect(learn)
  const {example}=info
  const related=bitesizeModules.filter(m=>freeLesson(m) && info.related.includes(m.id) && moduleOverview(m.id))
  const words=topic.name.split(' ')
  const last=words.pop()
  return <LearningHome>
    <main className={s.overview}>
      <a className={s.back} href="/bitesize">← All Bitesize modules</a>
      <div className={s.intro}>
        <h1 className="bl-section-title">{words.length?words.join(' ')+' ':''}<span>{last}</span></h1>
        <Image src={'/bl-bitesize/'+topic.id+'.webp'} alt={info.alt} width={840} height={560} unoptimized className={s.art}/>
        <div className={s.text}>
          <p>{info.question}</p>
          <p>{info.introduction}</p>
          {info.perspective && <p>{info.perspective}</p>}
          <a className="launch" href={learn}>Start the free module <span aria-hidden="true">→</span></a>
          <small>{topic.levels.length} {topic.levels.length===1?'level':'levels'} · No account required</small>
        </div>
      </div>
      <section className={s.example}>
        <h2>{example.title}</h2>
        <p>{example.setup}</p>
        <div className={s.pair}>
          {example.effects.map(item=><div key={item.term}><h3>{item.heading}</h3>
            <p>{item.text} <strong>{item.term}</strong>.</p>
            {item.detail && <p>{item.detail}</p>}</div>)}
        </div>
        <p>{example.question}</p>
        <details><summary>Check your answer</summary><p>{example.explanation}</p></details>
      </section>
      <section className={s.example}>
        <h2>What you’ll practice</h2>
        <p>{info.practice}</p>
        <p>Each Bitesize level includes an optional mini-game. Completing the level unlocks the practice exam questions, even if you skip the game.</p>
        <p>If you’re using the module as a guest, your progress stays in this browser. {betaMode
          ? 'If you already have an account, sign in to save your progress across devices and take an independent mastery check too.'
          : 'Alternatively, you can create a free account and sign in to save your progress across devices and take an independent mastery check too.'}</p>
        <a href={learn}>Open {topic.name} →</a>
      </section>
      <div className={s.sources}>
        <p>Developed by <a href="/why">Dr Richard May</a> BCBA-D UKBA(Cert)<br/>Associate Professor of Behaviour Analysis</p>
        <details><summary>References</summary>
          <ul className={s.references}>{info.readings.map(r=><li key={r.doi}>
            {r.authors} ({r.year}). {r.title} <em>{r.journal}, {r.volume}</em>({r.issue}), {r.pages}.{' '}
            <a href={'https://doi.org/'+r.doi}>https://doi.org/{r.doi}</a>
          </li>)}</ul>
        </details>
        {related.length>0 && <nav aria-label="Related modules">{related.map(m=>
          <a key={m.id} href={'/bitesize/'+m.id}>{m.name} →</a>)}</nav>}
      </div>
    </main>
  </LearningHome>
}
