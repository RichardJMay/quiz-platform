import { useMarginalPack } from '@/lib/useMarginalPack'
import { inviteLabel } from '../lib/beta'
import { marginalDifferencesEnabled } from '@/lib/fluency-availability'
import Link from 'next/link'
import { ArrowRight, Check, LockKeyhole, ChartNoAxesCombined } from 'lucide-react'
import { getPackGuide } from '@/lib/quiz-pathway'
import { OPTIONS_FLUENCY_AIM } from '@/lib/daily-progress'
import type { Pack, Evidence } from './fluency-records'
import './pack-path.css'

type Point = {
  label: string; mark: string; hint: string; href?: string; passed?: boolean; chart?: string
}

function Trail({afterBaseline}:{afterBaseline:boolean}) {
  const choose = afterBaseline
    ? 'M205 25 C213 105 98 77 125 222'
    : 'M250 121 C202 177 126 143 125 222'
  const route = 'M205 25 C225 74 292 59 250 121 C265 171 372 138 375 222 '+choose+
    ' M125 380 C125 411 121 413 125 469 M125 380 C130 428 370 385 375 469'
  return <svg className="pp-trail" viewBox="0 0 500 570" preserveAspectRatio="none" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={route} stroke="#eae5d6" strokeWidth="13"/>
    <path d={route} stroke="#a59f8d" strokeWidth="2" strokeDasharray="4 6"/>
    <g stroke="#292820" strokeWidth="2">
      <path d="M100 71l4-46m-11 46q8-3 16 0"/>
      <path d="M104 27q13-7 34 4l-10 7 8 10q-19-10-34-3Z" fill="#ffcf3d"/>
      <path d="M66 178l-6-9m9 8l1-15m2 15l7-7M409 400l-7-8m11 8l2-14m1 13l6-6"/>
      <g transform="translate(248 470) rotate(-9)">
        <path d="M0-19 6-6 20-5 9 4 12 18 0 11-14 18-10 4-21-6-6-6Z" fill="#ffda57"/>
        <path d="M-17-15l-6-6M16-15l7-7M0-26v-6"/>
      </g>
    </g>
  </svg>
}

function Checkpoint({point,index,current}: {point:Point;index:number;current:boolean}) {
  const content = <>
    <span className="pp-pin" aria-hidden="true">
      {point.passed ? <Check size={21} /> : point.href ? point.mark : <LockKeyhole size={16}/>}
    </span>
    <span className="pp-text">
      {current && <span className="sr-only">Suggested next step. </span>}
      {point.label}<small>{point.hint}</small>
    </span>
  </>
  return <li className={'pp-stop pp-'+index+(current?' pp-next':'')+(point.passed?' pp-passed':'')}>
    {point.href ? <Link href={point.href} className="pp-station">{content}</Link> :
      <span className="pp-station" aria-disabled="true">{content}</span>}
    {point.chart && <Link className="pp-chart" href={point.chart} aria-label={'View chart for '+point.label}>
      <ChartNoAxesCombined size={17} aria-hidden="true"/> Chart
    </Link>}
  </li>
}

function aim(days:number, rate:number) {
  return days >= 2 ? 'Mastered' : days === 1 ? 'Aim met on one day' : rate+' correct/min'
}

export default function PackPath({pack,area,name,record:r,register}: {
  pack:Pack; area:string; name:string; record?:Evidence; register:()=>void
}) {
  const marginal = useMarginalPack(pack.id)
  const guide = getPackGuide(pack.title)
  const id = encodeURIComponent(pack.id)
  const quiz = '/quiz?id='+id
  const progress = '/progress?id='+id
  const timing = !!r && (r.baseline || r.unlocked)
  const afterBaseline = !r || !!r.adaptive || !!r.baseline
  const baseline = r?.adaptive && !timing
  const complete = !!r && r.total > 0 && r.ready === r.total
  const pilot = Boolean(marginal.pack)
  const points: Point[] = [
    {label:'Baseline',mark:'1',passed:r?.baseline,href:baseline ? quiz : undefined,
      hint:!r ? 'Sign in to start' : r.baseline ? 'Completed' : r.unlocked ? 'Prior practice recognised' :
        !r.adaptive ? 'Not required' : r.baselinePending ? 'Resume baseline' : 'Untimed'},
    {label:'Build accuracy',mark:'2',passed:complete,
      href:r?.baseline ? quiz+'&stage=accuracy' : r && !r.adaptive && !timing ? quiz : undefined,
      hint:!r || baseline ? 'After baseline' : r.total ? r.ready+' of '+r.total+' ready' : 'Untimed practice'},
    {label:'Choose the term',mark:'3',href:timing ? quiz+'&stage=timing' : undefined,
      chart:timing ? progress+'&chart=choose' : undefined,passed:!!r && r.days >= 2,
      hint:timing && r ? aim(r.days,OPTIONS_FLUENCY_AIM) : afterBaseline ? 'After baseline' : 'After accuracy'},
    {label:'Type the term',mark:'+',href:r?.typed ? '/quiz?id='+encodeURIComponent(r.typed) : undefined,
      chart:r?.typed ? progress+'&chart=typed' : undefined,passed:!!r && r.typedDays >= 2,
      hint:'Optional · '+(r?.typed ? aim(r.typedDays,6) : r && !r.hasTyped ? 'Unavailable' : 'After accuracy')},
    {label:'Terms in context',mark:'4a',href:r?.context ? quiz+'&stage=context' : undefined,
      passed:r?.contextDone,hint:r?.contextDone ? 'Perfect set completed' : r?.context ? 'Match situations to terms' : !r?.days ? 'Meet the sprint aim once' : 'Not yet available'},
    {label:'Marginal differences',mark:'4b',href:pilot && r?.context ? quiz+'&stage=concept' : undefined,
      passed:pilot && r?.conceptDone,hint:!pilot ? (marginal.loading ? 'Checking availability…' : marginal.failed ? 'Reload to check availability' : 'Not yet available') : r?.conceptPending ? 'Resume set' :
        r?.conceptDone ? 'Perfect set completed' : r?.context ? 'Examples and nonexamples' : !r?.days ? 'Meet the sprint aim once' : 'Not yet available'},
  ]
  const priority = pilot && r?.conceptPending ? [5,0,1,2,4] : r?.days && r.context ? [4,5,2,1,0] : [0,1,2,4,5]
  const next = priority.find(i => points[i].href && !points[i].passed)
    ?? [2,1,0,4,5].find(i => points[i].href)
  const step = next === undefined ? undefined : points[next]
  const action = next === 0 ? (r?.baselinePending ? 'Resume baseline' : 'Start baseline') :
    next === 5 && r?.conceptPending ? 'Resume set' : step?.label
  return <div className="fl-spread pp-layout">
    <aside>
      <span className="fl-label">Fluency{r?.total ? ' · '+r.total+' terms' : ''}</span>
      <h1>{name.replace(/\s+(?=\d+$)/, '\u00a0')}</h1>
      <p>{guide?.theme || pack.description || area}</p>
      {r && r.total > 0 && r.started && <div className="pp-ready">
        <span className="fl-track" aria-hidden="true"><span style={{width:100*r.ready/r.total+'%'}}/></span>
        <small>{r.ready} of {r.total} terms ready</small>
      </div>}
      <div className="pp-actions">
        {!r ? <button className="fl-primary" onClick={register}>{inviteLabel}</button> :
          step?.href && <Link className="fl-primary" href={step.href}>{action}<ArrowRight size={17}/></Link>}
        {r?.started && <Link href={progress}>Pack progress ↗︎</Link>}
      </div>
      {r && <p className="pp-aim">{r.days >= 2 ? <><strong>Pack mastered.</strong> You met the sprint aim on {r.days} different days.</> :
        r.days === 1 ? <><strong>Aim met on one day.</strong> Repeat on another day to master the pack.</> :
        baseline ? 'Match each definition to a term at your own pace. You’ll see your score at the end.' :
        <>Choose {OPTIONS_FLUENCY_AIM} or more correct terms per minute with no errors or help. Meet the aim once to open available extra practice and on two different days to master the pack.</>}</p>}
      {r?.temporary && r.context && !r.days && <p>Temporary access to extra practice doesn’t count towards mastery.</p>}
      <details>
        <summary>How the path works</summary>
        <p>Gold marks the suggested step. Choose any open checkpoint. A tick marks a completed goal.</p>
        <p><strong>{afterBaseline ? 'After baseline, you can build accuracy or go straight to Choose the term.' : 'In this pack, build accuracy first to unlock Choose the term.'}</strong> Each term needs two correct answers without help in separate completed sessions to become ready.</p>
        <p>The sprint aim is {OPTIONS_FLUENCY_AIM} correct terms per minute with 100% accuracy and no help. Meet it on two different days to master the pack.</p>
        <p>Typing is optional. One successful Choose the term sprint opens Terms in context where available. {!marginalDifferencesEnabled && 'Marginal differences is coming soon.'} A retry counts even if you missed the aim earlier that day.</p>
        {guide && <p>Task list · {guide.codes}</p>}
      </details>
    </aside>
    <section className="pp-map" aria-label="Pack checkpoints">
      <Trail afterBaseline={afterBaseline}/>
      <ol>{points.map((point,index) => <Checkpoint key={point.label} point={point} index={index} current={next === index}/>)}</ol>
    </section>
  </div>
}
