import { marginalDifferencesEnabled } from '@/lib/fluency-availability'
import ClearChoice from './ClearChoice'
import Image from 'next/image'
import GuideTabs from './GuideTabs'
import Link from 'next/link'
import GuideLayout from '@/components/layout/GuideLayout'
import { OPTIONS_FLUENCY_AIM } from '../../lib/daily-progress'
import s from './page.module.css'

export const metadata = {
  title:'How it works | BehaviorLingo',
  description:'Explore the Fluency pack map, see a Bitesize lesson and learn how to play a Battle.',
}

function Trail({route}:{route:'bend'|'fork'|'apply'}) {
  const d = {
    bend:'M440 0C435 56 569 25 560 100',
    fork:'M560 0C546 64 245 15 250 100M560 0C580 60 765 22 750 100',
    apply:'M250 0C244 40 261 53 250 100M250 0C267 69 741 12 750 100',
  }[route]
  return <svg viewBox="0 0 1000 100" className={s.trail} preserveAspectRatio="none" fill="none" aria-hidden="true">
    <path d={d} vectorEffect="non-scaling-stroke" stroke="#eae5d6" strokeWidth="15"/>
    <path d={d} vectorEffect="non-scaling-stroke" stroke="#9b9480" strokeWidth="2" strokeDasharray="4 7" strokeLinecap="round"/>
  </svg>
}

function Flag() {
  return <svg className={s.flag} viewBox="0 0 100 86" aria-hidden="true" fill="none" stroke="#24251f" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 77Q27 73 44 76M25 75L34 9"/>
    <path d="M34 12Q53 2 80 16L65 27L77 40Q47 29 30 38Z" fill="#ffce37"/>
    <path d="M40 18Q51 14 64 19M21 21l-10-4M24 12l-4-8M41 67l7-7m-12 8 1-7"/>
  </svg>
}

export default function HowItWorksPage() {
  return <GuideLayout active="/how-it-works">
    <header className={s.intro}>
      <h1>How it works</h1>
    </header>
    <GuideTabs>
      <FluencyGuide />
      <ActivityGuide />
      <ActivityGuide battle />
    </GuideTabs>
  </GuideLayout>
}

function FluencyGuide(){
  return <>
    <div className={s.intro}>
      <p>Sign in, choose an area and open a fluency pack. The gold checkpoint suggests a next step. You can choose any open one.</p>
    </div>
    <figure className={s.map} aria-label="Annotated fluency pack map">
      <div className={s.start} id="baseline">
        <Flag/>
        <div className={s.stop}>
          <span className={s.pin}>1</span>
          <h2>Baseline</h2>
          <p>Match each definition to a term once, without hints or a timer. This shows you where to start.</p>
        </div>
      </div>
      <Trail route="bend"/>
      <div className={s.learn} id="accuracy">
        <div className={s.stop}>
          <span className={s.pin}>2</span>
          <h2>Build accuracy</h2>
          <p>Use hints and feedback in short sets. You can switch to a sprint as soon as you finish baseline.</p>
        </div>
      </div>
      <Trail route="fork"/>
      <div className={s.pair}>
        <div className={s.stop} id="fluency">
          <span className={s.pin}>3</span>
          <h2>Choose the term</h2>
          <span className={s.note}>After baseline</span>
          <p>Race the clock. Each correct match leaves fewer terms to scan. Missed choices stay in play. Aim for <strong>{OPTIONS_FLUENCY_AIM} correct/min</strong> with no errors or help.</p>
        </div>
        <div className={s.stop} id="readiness">
          <span className={s.pin}>+</span>
          <h2>Type the term</h2>
          <span className={s.note}>Optional</span>
          <p>When every term is ready, you can type from memory in packs with this option. Aim for <strong>6 correct/min</strong> without errors or prompts.</p>
        </div>
      </div>
      <Trail route="apply"/>
      <div className={s.pair}>
        <div className={s.stop} id="context">
          <span className={s.pin}>4a</span>
          <h2>Terms in context</h2>
          <p>Read a situation and choose the term it illustrates.</p>
        </div>
        <div className={s.stop}>
          <span className={s.pin}>4b</span>
          <h2>Marginal differences</h2>
          {!marginalDifferencesEnabled && <p><strong>Coming soon</strong></p>}
          <p>Pick the example that fits and see why the others fall short.</p>
        </div>
      </div>
      <figcaption className={s.aim}>
        <Star />
        <div><h2>When do I move on?</h2>
          <p>Meet the <strong>Choose the term</strong> aim once to open 4a and 4b where available. A retry counts. Meet it on <strong>two different days</strong> to master the pack.</p>
        </div>
      </figcaption>
    </figure>
    <section className={s.after} id="records" aria-label="Practice tips">
      <details id="support"><summary>When is a term ready?</summary>
        <p>Answer correctly without help in two completed sessions, even on the same day. Your latest independent answer must be correct. See which terms need another check under Term readiness in My progress.</p>
      </details>
      <details><summary>Do I have to finish accuracy first?</summary>
        <p>After baseline you can switch between learning sets and timed choices. Some packs use an earlier pathway or recognise past practice. Follow the open checkpoints on your map.</p>
      </details>
      <details><summary>How do I read my chart?</summary>
        <p>Tap Chart beside a sprint. The lines connect your first independent scores each day. Dark green dots show correct responses, pale green dots show retries and crosses show errors. Tap a date again to see each sprint.</p>
      </details>
      <div className={s.links}>
        <Link href="/#fluency">Choose a pack <span aria-hidden="true">→</span></Link>
        <Link href="/science#example-fluency">Try the Fluency example ↗</Link>
      </div>
    </section>
  </>
}

function Star(){
  return <svg viewBox="0 0 72 72" fill="none" stroke="#23241e" strokeWidth="2.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
          <path d="M32 9L43 26L64 26L50 42L56 62L36 53L18 66L20 44L3 32L25 28Z" fill="#ffce37"/>
          <path d="M10 19L4 13M18 13L14 4M52 15L59 7M58 18L68 14"/>
        </svg>
}

const moduleMap = {
  questions:[
    ['Do I need to finish a Fluency pack first?','No. You can open a Bitesize module directly. The placement quiz helps you decide where to begin.'],
    ['What if I miss a question on the check?','Read the feedback at the end, revisit the relevant level and try another check. You can still practise and play while you work towards the sprint.'],
    ['Where is my progress saved?','Schedules saves completed activities in this browser when storage is available. Return on the same device and browser. If you leave a level partway through, its practice restarts.'],
  ],
  action:'Browse Bitesize modules',
  url:'/bitesize',
}
const battleMap = {
  questions:[
    ['Which topic can I play?','Motivating Operations is open. Sign in and choose any of its four simulated opponents. The Schedules illustration above shows how a round works.'],
    ['What do faded and grey opponents mean?','Faded teams are coming soon. Beat an opponent and their picture turns grey. You can challenge them again. Wins are remembered in this browser for your account.'],
    ['Does a win count towards mastery?','No. Battle results are separate from Bitesize mastery checks and Fluency aims. You can choose an opponent without completing a module.'],
  ],
  action:'Explore matchups',
  url:'/battles',
}

function ActivityGuide({battle=false}:{battle?:boolean}){
  const map=battle?battleMap:moduleMap
  return <>
    {battle?<BattleGuide/>:<ModuleGuide/>}
    <section className={s.after} aria-label={battle?'Battle tips':'Bitesize tips'}>
      {map.questions.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}
      <div className={s.links}>
        {battle ? <a href={map.url} target="_blank" rel="noopener noreferrer">{map.action} <span aria-hidden="true">↗</span></a>
          : <Link href={map.url}>{map.action} →</Link>}
        <Link href={battle?'/science#example-battles':'/science#example-bitesize'}>Try the {battle?'Battles':'Bitesize'} example ↗</Link>
      </div>
    </section>
  </>
}

const activities = [
  ['learn',440,'Learn the rule','A worked example','See the answer and the reason together. Here the wait changes each time. Food or points follow the first response after each wait. That makes it a variable interval.','A worked example highlights Variable interval in green and explains why.'],
  ['transfer',510,'Try it without clues','Read a record','As the hints fade, you make more of the decisions. Look at the steps on this chart. They get closer together as the response rate increases. Can you spot the pattern?','A cumulative record curves upwards above four descriptions of response patterns.'],
  ['arcade',620,'Play a mini-game','Brick breaker','Earn tokens during practice. In this game, tokens turn into balls. Steer the paddle to break a row of bricks and challenge a myth about schedules. Arcade rounds are optional.','Three rows of myth bricks sit above a ball and paddle in Brick breaker.'],
] as const

function ModuleGuide(){
  return <section aria-label="Inside a Bitesize module">
    <div className={s.intro}><p>Take one tricky topic at a time. Here’s a look inside Schedules of Reinforcement. Choose a level or take a short placement quiz to find a starting point.</p></div>
    <div className={s.gallery}>
      {activities.map(([file,height,title,label,description,alt])=>
        <figure key={file}>
          <div className={s.cutout}>
            <Image width={510} height={height} src={'/bl-guide/'+file+'.webp'} alt={alt} unoptimized/>
          </div>
          <figcaption>
            <span className={s.note}>{label}</span>
            <h2>{title}</h2><p>{description}</p>
          </figcaption>
        </figure>)}
    </div>
    <div className={s.finish}>
      <Star/>
      <div><h2>Check for mastery</h2>
        <p>Apply the ideas to new cases, then try the independent check. In Schedules, you answer 15 questions across five levels without hints. Feedback comes at the end. Get all 15 right to unlock the 60-second sprint.</p>
      </div>
    </div>
  </section>
}

const notes = [
  ['Your score','Each correct answer helps. Finishing sooner adds a bonus, but accuracy carries more weight. The higher score out of 100 wins.'],
  ['Your opponent','Nia has four correct answers to your five. The yellow panel shows who’s ahead.'],
  ['The clock','You have 60 seconds for ten questions. The bar shows the time left. Unanswered questions earn no credit.'],
  ['The question','Match a definition or example to a term. Here the count stays constant, so the answer is fixed ratio.'],
  ['The answer bank','You start with 12 choices, including two decoys. Each correct match flashes green and disappears. A missed choice stays in play.'],
  ['Feedback','After a miss, the correct term appears here. At the end, you can review errors and questions you didn’t reach.'],
]
function BattleGuide(){
  return <section aria-label="Inside a Battle">
    <div className={s.picker}>
      <Image src="/bl-guide/opponents.webp" width={1100} height={634} alt="Schedules of Reinforcement opponent picker. Nia is selected, with Felix, Jo and Dev at higher levels." unoptimized/>
      <div>
        <span className={s.note}>Schedules of Reinforcement</span>
        <h2>Choose your opponent</h2>
        <p>Each rival brings a different challenge. The bars above each portrait show the level. Start with Nia for simple schedules or take on Dev for compound schedules and finer distinctions.</p>
        <p>Check the topic beside Start battle. Your simulated opponent has a minute to answer ten questions, just like you.</p>
      </div>
    </div>
    <div className={s.mid}>
      <h2>Five down, five to go</h2>
      <p>You’re ahead of Nia by 5.5 points with 34 seconds left. The game is paused here so you can try the sixth answer.</p>
    </div>
    <figure className={s.battle}>
      <ClearChoice>
        <Image width={510} height={730} src="/bl-guide/match.webp" alt="Question six of ten. You have 11.3 points and Nia has 5.8. Five answers have cleared. The prompt asks which schedule requires a constant response count." unoptimized/>
        <svg viewBox="0 0 510 730" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          {['M-30 48 Q-10 23 65 45 l-12 -9 M65 45 l-16 3','M540 53 Q512 15 419 31 l12 -8 M419 31 l16 4','M-30 188 Q-20 149 36 144 l-12 -5 M36 144 l-11 8','M540 250 Q490 218 393 223 l14 -7 M393 223 l13 6','M-30 479 Q20 536 116 525 l-12 -5 M116 525 l-10 10','M540 620 Q470 655 133 630 l13 -5 M133 630 l12 8'].map((d,i)=><path key={i} d={d}/>)}
        </svg>
        {[6.6,7.3,25.8,34.3,65.6,85].map((top,i)=><span key={i} aria-hidden="true" style={{top:top+'%'}}>{i+1}</span>)}
      </ClearChoice>
      <figcaption className={s.notes}>
        {notes.map(([title,text],i)=><div key={title}>
          <h2><span aria-hidden="true">{i+1}</span>{title}</h2><p>{text}</p>
        </div>)}
      </figcaption>
    </figure>
    <div className={s.parallel}>
      <h2>Fewer choices with every correct match</h2>
      <p>In this battle, five correct answers have taken the bank from 12 terms to seven. The next correct match leaves six. The same thing happens in a Choose the term sprint. As you clear the board, there’s less to scan. The clock keeps running at the same pace.</p>
      <a href="/science#ref-23">Read about shrinking answer banks ↗</a>
    </div>
  </section>
}
