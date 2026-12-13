import LearningHome from '../LearningHome'
import Pack from './Pack'
import s from './page.module.css'

export const metadata = {title:'Bitesize modules'}

const topics = [
  {
    id:'motivation', name:'Motivating Operations',
    href:'/bitesize/preview/motivation',
  },
  {
    id:'schedules', name:'Schedules of Reinforcement',
    href:'/bitesize/preview/schedules',
  },
  {
    id:'stimulus', name:'Stimulus Control',
    href:'/bitesize/preview/stimulus',
  },
] as const

export default function BitesizePage() {
  const local=process.env.NODE_ENV==='development'
  // Point this at a separate host only when the standalone modules are ready.
  const host=process.env.BITESIZE_PREVIEW_ORIGIN?.replace(/\/+$/,'')
  const published=host && /^https:\/\/[a-z0-9.-]+$/i.test(host) ? host : null
  return <LearningHome>
    <main className={s.library}>
      <a className={s.back} href="/">← Home</a>
      <div className={s.intro}>
        <h1>Bitesize <span>modules</span></h1>
        <p>Work through guided examples, try a mini-game and check what you can do without help.</p>
      </div>
      <section className={s.shelf} aria-label="Choose a module">
        {topics.map(topic=><Pack key={topic.id} {...topic}
          available={local || !!published}
          href={local ? topic.href : published ? published+'/'+topic.id+'.html' : ''}/>)}
      </section>
      <p className={s.note}>{local || published
        ? 'Modules open in a new tab. Progress is separate from your account.'
        : 'Preview a lesson while we prepare the full modules.'} <a href="/how-it-works#bitesize"><u>How it works ↗</u></a></p>
    </main>
  </LearningHome>
}
