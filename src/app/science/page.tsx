import { research } from './research'
import Chapters from './Chapters'
import Link from 'next/link'
import GuideLayout from '@/components/layout/GuideLayout'
import s from './page.module.css'

export const metadata = {
  title: 'The science behind your practise | BehaviorLingo',
  description: 'Explore the science behind Fluency, Bitesize and Battles with a hands-on example from schedules of reinforcement.',
}

const principles = [
  ['baseline','Start with what you know','Baseline (pretest)','Your first pass through a pack gives you one chance at each term, without hints, feedback or a timer. Those answers help shape your first practice set.'],
  ['adaptive','Give tricky terms more attention','Adaptive teaching and Bayesian Knowledge Tracing','A correct answer might be a guess. A mistake might be a slip. As you answer, the model updates its estimate of how well you know each term. That helps us choose what to practise next. Your independent answers determine readiness.'],
  ['interspersal','Return to a familiar idea','Interspersal','A pack can mix terms you’ve learnt with new ones. This short example revisits an earlier question. One correct answer alone doesn’t establish mastery.'],
  ['support','Use a clue, then try without it','Prompt fading and transfer of stimulus control','A clue draws attention to the deciding feature. Later you meet the idea in different words without that clue. Supported answers don’t count towards readiness.'],
  ['fluency','Build speed without losing accuracy','Fluency and gamification','In a pack, reach the speed aim with every answer correct and no help to unlock the next available activity. Meet it on two different dates for fluency mastery. A retry can count. The chart highlights your first run each day.'],
  ['acquisition','Recall the name','Retrieval practice','Try to produce the term from memory. In a pack, a term is ready after correct independent answers in two completed sessions, which can include baseline. Your latest independent answer in a completed session must also be correct.'],
  ['generalisation','Find the rule in a new setting','Conceptual generalisation','Terms in context asks you to recognise a rule in a new situation. Preview Marginal differences here while it’s paused in packs. Compare two similar cases and spot the detail that changes the answer.'],
]

export default function SciencePage() {
  return <GuideLayout active="/science">
    <article className={s.page}>
      <header className={s.intro}>
        <h1>
  The science behind{' '}
  <span className={s.mark} role="img" aria-label="BehaviorLingo">
    behavior
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <path
        fill="currentColor"
        d="M36 0H64V36H100V64H64V100H36V64H0V36H36Z"
      />
    </svg>
    lingo
  </span>
</h1>
        <p>We use <strong>evidence-based instructional design</strong> to help you recall behaviour analysis terms, build fluency and recognise when a concept applies.</p>
      </header>
      <Chapters fluency={principles} />
      <div className={s.end}>
        <div className={s.links}>
          <Link href="/#fluency">Choose a pack <span aria-hidden="true">→</span></Link>
          <Link href="/how-it-works">See the pack map ↗</Link>
        </div>
        {/* A direct #ref-N link can make the browser open both native disclosures
            before hydration. Leave that state with the browser on these two levels only. */}
        <details className={s.reading} id="sources" suppressHydrationWarning>
          <summary>Research behind the design</summary>
          <p>Choose a question to see the research behind each activity. These studies examine teaching methods across different settings. They don’t tell us how using BehaviorLingo affects exam pass rates.</p>
          {research.map(({heading,note,papers})=><details key={heading} className={s.topic} suppressHydrationWarning>
            <summary>{heading}</summary>
            <p>{note}</p>
            <ul>{papers.map(([id,authors,year,title,journal,pages,source])=>
              <li key={id} id={'ref-'+id}>
                {authors && authors+' ('+year+'). '}
                <a href={source.startsWith('https://')?source:'https://doi.org/'+source}>{title}</a>.
                {!authors && ' ('+year+').'} <i>{journal}</i>, {pages}.
              </li>)}</ul>
          </details>)}
        </details>
      </div>
    </article>
  </GuideLayout>
}
