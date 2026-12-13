import { integratedLessonsEnabled } from '../../server/bitesize-access'
import { bitesizeModules } from '../../lib/bitesize'
import LearningHome from '../LearningHome'
import Pack from './Pack'
import s from './page.module.css'

export const metadata = {title:'Bitesize modules'}

export default function BitesizePage() {
  const integrated=integratedLessonsEnabled()
  // Point this at a separate host only when the standalone modules are ready.
  const host=process.env.BITESIZE_PREVIEW_ORIGIN?.replace(/\/+$/,'')
  const published=host && /^https:\/\/[a-z0-9.-]+$/i.test(host) ? host : null
  return <LearningHome>
    <main className={s.library}>
      <a className={s.back} href="/">← Home</a>
      <div className={s.intro}>
        <h1 className="bl-section-title">Bitesize <span>modules</span></h1>
        <p>Work through guided examples, try a mini-game and check what you can do without help.</p>
      </div>
      <section className={s.shelf} aria-label="Choose a module">
        {bitesizeModules.map(topic=><Pack key={topic.id} id={topic.id} name={topic.name}
          tracksLevels={integrated && !!topic.integrated}
          available={!!topic.integrated && (integrated || !!published)}
          href={integrated ? (topic.integrated ? '/bitesize/'+topic.id : '/bitesize/preview/'+topic.id) : published ? published+'/'+topic.id+'.html' : ''}/>)}
      </section>
      <p className={s.note}>{integrated || published
        ? integrated ? 'Sign in to save your progress in Motivating Operations.' : 'Modules open in a new tab. Progress is separate from your account.'
        : 'More modules are on the way.'} <a href="/how-it-works#bitesize"><u>How it works ↗</u></a></p>
    </main>
  </LearningHome>
}
