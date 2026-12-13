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
  ['support','Use a hint, then try without it','Error control and transfer of stimulus control','Fewer choices or a worked example can help you avoid repeating a mistake. Later you meet the term without the prompt, sometimes in different words. Can you still recognise the feature that matters? Supported answers don’t count towards readiness.'],
  ['interspersal','Mix new learning with review','Interspersal','A familiar term can turn up between two you find difficult. You keep practising what you know while giving the harder terms more attention.'],
  ['acquisition','Bring the answer to mind','Retrieval practice','Try to name the term before you look at the choices. During teaching you get feedback straight away. For a term to be ready, answer independently and correctly in two separate completed sessions. Your latest independent answer must also be correct.'],
  ['fluency','Build speed without losing accuracy','Fluency and gamification','In a sprint, correct choices disappear and missed ones stay in play. Each one you clear brings you closer to finishing the pack. You race your own aim. Meet it once to open the next available activities, then meet it on a different day to show mastery. Your chart lets you compare first attempts across days.'],
  ['generalisation','Spot what makes an example fit','Conceptual generalisation','Terms in context asks you to recognise the same concept in a new setting. Marginal differences puts two similar situations side by side. Can you tell when one small change means the term no longer applies?'],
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
