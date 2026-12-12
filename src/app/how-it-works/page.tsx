import type { Metadata } from 'next'
import Link from 'next/link'
import InformationLayout from '@/components/layout/InformationLayout'
import shared from '@/components/layout/InformationLayout.module.css'
import styles from './page.module.css'

export const metadata: Metadata = {
  title: 'How it works | BehaviorLingo',
  description: 'Your pack journey: baseline, targeted learning, daily options timings, term readiness, optional typed practice and questions in context.',
}

function PackJourney() {
  return <section className={shared.section} aria-labelledby="journey-title">
    <h2 id="journey-title">Your pack journey</h2>
    <figure className={styles.journey} aria-labelledby="journey-title" aria-describedby="journey-caption">
      <div className={styles.node}><span className={styles.nodeLabel}>01 / START HERE</span>
        <h3>Check your starting point</h3><p>Complete an untimed baseline covering every term. No hints or feedback during the check.</p></div>
      <div className={styles.connector} aria-hidden="true" />
      <p className={styles.parallelLabel}>02 / After baseline, use both as you need them</p>
      <div className={styles.parallel}>
        <div className={styles.node}><h3>Accuracy learning sets</h3><p>Learn terms that need work, review familiar ones and use help when needed.</p></div>
        <div className={styles.node}><h3>Daily options timings</h3><p>Practise the whole pack and track corrects and errors. Aim for 100% and 14 correct/min.</p></div>
      </div>
      <div className={styles.connector} aria-hidden="true" />
      <div className={styles.ready}><h3>Every term ready</h3><p>For each term: correct without help in two completed sessions, with the latest independent answer correct.</p></div>
      <div className={styles.connector} aria-hidden="true" />
      <div className={styles.branches}>
        <div className={styles.node}><span className={styles.nodeLabel}>03A / OPTIONAL</span><h3>Typed practice opens</h3>
          <span className={styles.requirement}>Requires every term ready</span><p>Type the term from its definition. Aim for 100% and 6 correct/min. A letter prompt is available.</p></div>
        <div className={styles.node}><span className={styles.nodeLabel}>03B / APPLY THE CONCEPTS</span><h3>Practice questions open</h3>
          <span className={styles.requirement}>Requires every term ready + the daily options timing aim</span><p>Match situations to the terms they illustrate in separate timed practice.</p></div>
      </div>
      <figcaption id="journey-caption" className={styles.caption}>Move between learning sets and options timings throughout your practice. Typed practice is optional. Practice questions unlock from your options readiness and timing results; completing typed practice is not required.</figcaption>
    </figure>
  </section>
}

export default function HowItWorksPage() {
  return <InformationLayout active="journey">
    <section className={shared.hero} aria-labelledby="page-title">
      <p className="bl-kicker">How it works</p><h1 id="page-title">A clear path through every pack.</h1>
      <p className={shared.lede}>Find your starting point, learn the terms that need work and take daily timings to see your progress. Here is what to do, what the targets mean and what opens next.</p>
      <div className={shared.pageLinks}><Link href="/#modules">Browse modules →</Link><Link href="/science">Explore The Science →</Link></div>
    </section>
    <PackJourney />
    <nav className={shared.toc} aria-label="On this page"><a href="#baseline">Starting point</a><a href="#accuracy">Learning sets</a><a href="#fluency">Daily timings</a><a href="#readiness">Readiness &amp; typed</a><a href="#context">Practice questions</a><a href="#records">Your progress</a></nav>
    <section id="baseline" className={shared.section}><span className={shared.sectionNumber}>01 / YOUR STARTING POINT</span><h2>Choose a pack. Check what you know.</h2>
      <div className={shared.prose}><p>Sign in, choose a content area and open an options pack. Its baseline presents every term once, using a full answer bank. It is untimed, and there are no prompts or answer-by-answer feedback.</p>
      <p>Afterwards, the pack summary keeps your original baseline score alongside the number of terms currently ready. Your baseline is a starting record; it does not replace your latest progress.</p></div>
    </section>
    <section id="accuracy" className={shared.section}><span className={shared.sectionNumber}>02 / LEARN WHAT NEEDS WORK</span><h2>Use short accuracy learning sets.</h2>
      <div className={shared.prose}><p>Each set contains up to ten terms, mainly those needing practice, with familiar terms mixed in for review. Choose the term matching each definition. You get feedback after answering, and the options stay available throughout the set.</p>
      <p>Definitions may use their original wording or a subtle rephrasing. Both count as practice of the same term.</p>
      <div id="support" className={styles.support}><h3>Help is there when you need it.</h3><p>Choose fewer options, or study an example alongside the definition. Use that support to learn, then show you can answer without it in later checks. Helped answers are recorded as practice; they do not certify the term.</p></div></div>
    </section>
    <section id="fluency" className={shared.section}><span className={shared.sectionNumber}>02 / MEASURE PROGRESS ALONGSIDE LEARNING</span><h2>Take a daily options timing.</h2>
      <div className={shared.prose}><p>Options timings are available as soon as baseline is complete. You can use them while continuing your accuracy learning sets. Each timing covers the whole pack; correctly answered options disappear as you go.</p>
      <p>The first eligible timing completed without help each day is your daily probe. Further runs are practice and can also earn access to generalisation activities. Aim for <strong>100% accuracy and at least 14 correct responses per minute</strong> on that daily probe, or average at least 14 correct/min across three consecutive independent timings on the same day, each at 100% accuracy.</p>
      <p>Unassisted timing answers also contribute to individual term readiness. Finish the whole run for its evidence to count. If terms still need work, return to an accuracy learning set and use another timing to track progress.</p></div>
    </section>
    <section id="readiness" className={shared.section}><span className={shared.sectionNumber}>03 / SEE WHAT IS READY</span><h2>Two sessions, term by term.</h2>
      <div className={shared.prose}><p>A term is ready after correct answers without help in <strong>two distinct completed sessions</strong>, provided its latest independent answer is correct. Baseline, independent accuracy checks and unassisted options timings can contribute. Sessions can happen on the same day.</p>
      <ul className={styles.readiness}><li><i className={`${styles.light} ${styles.red}`} aria-hidden="true" /><strong>Red:</strong> needs practice</li><li><i className={`${styles.light} ${styles.amber}`} aria-hidden="true" /><strong>Amber:</strong> another check needed</li><li><i className={`${styles.light} ${styles.green}`} aria-hidden="true" /><strong>Green:</strong> ready</li></ul>
      <p>A later independent error means the term needs another check. A perfect score on a short learning set does not make the whole pack ready: every term needs its own evidence.</p>
      <h3>When every term is ready, typed practice opens.</h3><p>Switch the category view to Typed and choose the matching pack. Type each term from its definition, aiming for <strong>100% and at least 6 correct/min</strong>. You can use the first-letter prompt; that run will be marked as supported practice.</p>
      <p>Case, spaces and hyphens are flexible. A single spelling slip in a longer term can count when it matches only that term. Feedback shows the canonical spelling. Once typed practice is unlocked, it stays available; you can continue reviewing terms that need work.</p></div>
    </section>
    <section id="context" className={shared.section}><span className={shared.sectionNumber}>04 / USE THE CONCEPTS IN CONTEXT</span><h2>Unlock practice questions.</h2>
      <div className={shared.prose}><p>Practice questions open when <strong>every term is ready</strong> and <strong>your first daily options timing reaches 100% and at least 14 correct/min, or three consecutive independent timings on the same day each reach 100% and average at least 14 correct/min</strong>. These two achievements can happen in either order.</p>
      <p>Read a situation and select the term it illustrates. These are timed runs with disappearing options, kept in their own progress record. They give you another way to practise the concepts beyond definition matching.</p></div>
    </section>
    <section id="records" className={shared.section}><h2>Read your progress at a glance.</h2>
      <p className={shared.prose}>Open Progress, select a content area, then a pack. Its options and typed records appear together.</p>
      <dl className={shared.records}><div><dt>Accuracy</dt><dd>Every completed scored set and timing, with help marked.</dd></div><div><dt>Term readiness</dt><dd>Which terms need practice, another check or are ready.</dd></div><div><dt>Options fluency</dt><dd>Observed corrects and errors against the aim, with estimated curves after five eligible practice days.</dd></div><div><dt>Typed fluency</dt><dd>Observed corrects and errors on a daily PT-style chart.</dd></div><div><dt>Cumulative progress</dt><dd>Completed practice and packs achieving readiness and fluency, accumulating over time.</dd></div><div><dt>Practice questions</dt><dd>A separate record of your accuracy and pace with situations.</dd></div></dl>
    </section>
    <section className={shared.section}><h2>A few useful details.</h2>
      <details className={shared.details}><summary>Can I choose what to work on?</summary><p>Yes. Choose a content area and pack that suits your current study. Within a pack, you can move between accuracy learning and options timings after baseline.</p></details>
      <details className={shared.details}><summary>What if I leave partway through?</summary><p>Return to the same pack to resume an unfinished baseline or learning set. A timing must be completed and saved to contribute to progress; start a new timing if you left before finishing.</p></details>
      <details className={shared.details}><summary>Does using help spoil my progress?</summary><p>Help is part of practice. It is recorded so you can distinguish supported work from independent checks. Use another completed session without help to show readiness.</p></details>
      <details className={shared.details}><summary>How should I use the charts?</summary><p>Compare your daily correct and error rates with your earlier runs and the aim. Return to learning sets for terms needing work. Both charts show a fixed 90-day window; older records remain saved. The Science page explains the charts and model assumptions.</p></details>
    </section>
    <div className={shared.cta}><p>Choose a pack and find your starting point.</p><Link className="bl-button bl-button-primary" href="/#modules">Browse modules</Link><Link href="/science">Read The Science →</Link></div>
  </InformationLayout>
}
