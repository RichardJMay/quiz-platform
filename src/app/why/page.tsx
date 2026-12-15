import Image from 'next/image'
import Link from 'next/link'
import GuideLayout from '@/components/layout/GuideLayout'
import s from './page.module.css'

export const metadata = {
  title: 'Why I built BehaviorLingo | Dr Richard May',
  description: 'Dr Richard May on twenty years of teaching behavior analysis and the thinking behind BehaviorLingo.',
}

export default function WhyPage() {
  return <GuideLayout active="/why">
    <article className={s.letter}>
      <header>
        <h1>Why I built <span className={s.mark} role="img" aria-label="BehaviorLingo">behavior<svg viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" d="M36 0H64V36H100V64H64V100H36V64H0V36H36Z"/></svg>lingo</span></h1>
        <figure className={s.author}>
          <Image className={s.portrait} src="/richard-may.webp" alt="" width={1254} height={1254} priority sizes="(max-width: 760px) 235px, (max-width: 1200px) 32vw, 380px" />
          <figcaption>
            <strong>Dr Richard May <span>BCBA-D UKBA(Cert)</span></strong>
            Associate Professor of Behaviour Analysis
          </figcaption>
        </figure>
      </header>
      <div className={s.copy}>
        <p className={s.lead}>I have taught behavior analysis for over twenty years. In this time, I have seen many students prepare for university and certification exams using a familiar routine of mock exam banks, flashcard packs, and repetition. <strong>A lot of repetition.</strong></p>
        <p>It is easy to see why this approach is appealing. The materials are now widely available, and working through them feels effortful and productive. The practice also breeds a sense of preparedness and confidence.</p>
        <p>In my experience, however, the learning benefits of massed practice and repetition are largely conditional on the quality of the instructional materials that students are using. Repetition with poorly sequenced material can easily reinforce guesswork and create an illusion of mastery. When it comes to exam preparation, more is not necessarily always better.</p>
        <p>Consider some of the sobering statistics on certification pass rates. Even graduates of behavior analysis programmes with extensive supervised fieldwork pass the BACB exam around half of the time on the first attempt <a href="https://www.bacb.com/about/bacb-certificant-annual-report-data/"> (e.g., 51% of first-time candidates passed in 2025)</a>.</p>
        <p>There is, of course, an irony here. We are a little like the cobbler whose children go without shoes. We seem to be actively ignoring the instructional technologies our own science produced!</p>
        <p>Skinner’s teaching machines, Keller’s Personalized System of Instruction, Precision Teaching, programmed instruction, Engelmann and Carnine’s Direct Instruction, Markle and Tiemann’s systematic concept analysis, and Layng’s generative instruction have all laid out how to engineer mastery. Not to mention many of the important advances in instructional design and learning science from outside our own field.  Yet, in my experience, almost none of these hard-won and evidence-informed tactics appear in commercial behavior-analytic revision tools.</p>
        <p>In my professional role as a researcher, I have spent quite a bit of time studying evidence, instructional design and technology, and ways to translate behavioral principles into practical teaching tools. Rather than leaving that evidence sitting in journals, let's put it to good use</p>
        <details className={s.studies}>
          <summary>Selected papers from my own research</summary>
          <ul>
            <li>Evaluating educational technology and evidence<br/>
              <a href="https://doi.org/10.1111/bjet.13192">Our review of the SMART program</a> · <a href="https://doi.org/10.1371/journal.pone.0350142">Evidence reviews in behavior analysis</a></li>
            <li>Teaching in classrooms<br/>
              <a href="https://doi.org/10.1002/jaba.563">Stimulus equivalence and language learning</a> · <a href="https://doi.org/10.1002/pits.22496">Adapting the Good Behavior Game</a></li>
            <li>Designing instruction<br/>
              <a href="https://doi.org/10.1177/17470218231210446">A randomised trial of errorless teaching strategies</a> · <a href="https://doi.org/10.1016/j.ridd.2019.103521">Our review of errorless learning procedures</a></li>
            <li>Supporting instructors<br/>
              <a href="https://pure.southwales.ac.uk/en/publications/effects-of-a-stimulus-prompt-display-on-therapists-accuracy-rate-/">Helping teachers to deliver effective instruction</a></li>
          </ul>
        </details>
        <p className={s.idea}>I built Behaviorlingo around a simple idea. Our study tools should reflect the best of our own science.</p>
        <p>I designed the platform around three ways to learn the language of behavior analysis — structured fluency Packs, short Bitesize subject modules, and head-to-head competitive Battles. If you are interested you can do a deep dive into the <Link href="/science">supporting evidence for these approaches</Link>, the influences are drawn from both inside and outside behavior analysis.</p>
        <p>Happy (effective) studying!</p>
        <footer className={s.signature}>
          <strong>Dr Richard May <small>BCBA-D</small></strong>
          <div>
            <a href="https://scholar.google.com/citations?user=FPSlzrAAAAAJ&amp;hl=en">Google Scholar ↗</a>
            <a href="https://richardjmay.github.io/">Academic website ↗</a>
          </div>
        </footer>
      </div>
    </article>
  </GuideLayout>
}
