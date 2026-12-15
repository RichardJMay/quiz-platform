'use client'

import { useEffect, useRef, useState } from 'react'
import { initialKnowledge, updateKnowledge, selectTeachingTerms } from '../../lib/adaptive-accuracy'
import { OPTIONS_FLUENCY_AIM } from '../../lib/daily-progress'
import { gradeTypedAnswer } from '../../lib/typed-answer'
import PracticePair, { focusStep } from './PracticePair'
import s from './page.module.css'

const ratio = 'Fixed ratio'
const interval = 'Fixed interval'
const bank = [interval, 'Variable ratio', ratio, 'Variable interval']
const terms = bank.map(id => ({id, term_text:id}))

// Compare two otherwise identical targets competing for one slot.
// The other terms in this short illustration are scheduled review.
function firstTarget(correct:boolean) {
  const prior = initialKnowledge(null)
  return selectTeachingTerms([ratio,interval].map(id => ({
    id, certified:false, lastSeenAt:null, hasConfusion:false,
    erroredLastSession:id===ratio && !correct,
    pKnown:id===ratio ? updateKnowledge(prior,correct?'correct':'incorrect',bank.length) : prior,
  })),{sessionLength:1,targetFraction:1})[0]
}

// This sample asks about a reinforcer after every fifth response.
export function matchesSchedule(value:string){
  const compact=value.trim().toLowerCase().replace(/[.\s‐‑–—-]/g,'')
  if(/^(fr|fixedratio)5?$/.test(compact))return true
  if(/\d/.test(value))return false
  return gradeTypedAnswer(value,ratio,terms).isCorrect
}

export default function Walkthrough({next,principles}:{next:()=>void;principles:string[][]}) {
  const [step,setStep] = useState(0)
  const [baseline,setBaseline] = useState('')
  const [answer,setAnswer] = useState('')
  const [hint,setHint] = useState(false)
  const [typed,setTyped] = useState('')
  const [reviewKnown,remember] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const early = firstTarget(baseline===ratio)===ratio
  const teach = 1
  const review = 2
  const stages = [
    ['Baseline','Reinforcement follows a set number of responses. Which schedule fits?'],
    early ? ['Build accuracy','Which schedule requires the same number of responses each time?'] : ['Build accuracy','After each reinforcer, 20 seconds must pass. The first response after that earns the next reinforcer. Which schedule fits?'],
    ['Review',reviewKnown?'A stamp is awarded for every four tickets checked. Which schedule fits?':'Reinforcement follows a set number of responses. Which schedule fits?'],
    ['Try without help','Reinforcement depends on completing a constant number of responses, however long they take. Which schedule fits?'],
    ['Mini-sprint',''],
    ['Type the term · optional','A reinforcer follows every fifth response. Type the schedule name or its abbreviation.'],
    ['Terms in context','A café gives Sam a free coffee for every eight coffees bought. Which schedule is this?'],
    ['Marginal differences · preview','Both cafés mention six. Which one uses a fixed ratio?'],
  ]
  const choices = ['A free coffee after every six purchases.','A free coffee on the first purchase at least six days after the last reward.']
  const [label,question] = stages[step]
  const options = step===7 ? choices : step===teach && hint ? bank.slice(0,3) :
    step===6 ? [interval,bank[3],bank[1],ratio] : step===review ? [ratio,bank[1],bank[3],interval] : step===0 ? bank : [bank[3],ratio,interval,bank[1]]
  const intervalItem = step===1 && !early
  const target = intervalItem ? interval : step===7 ? choices[0] : ratio
  const right = answer===target
  const note = step===1 ? (early
    ? 'You chose '+baseline.toLowerCase()+'. That wasn’t the match. In a full baseline you get no feedback. Here you can see why we revisit this term first.'
    : 'You got fixed ratio right. In a full baseline you get no feedback. Here we show why a different term comes next.') :
    step===review ? (reviewKnown?'You matched this rule earlier. Can you find it in a different setting?':'Let’s revisit the first definition before moving on.') :
    step===3 ? 'Here’s the same idea in different words. Look for the feature that stayed the same.' :
    step===5 ? 'In eligible packs, typing opens when all terms are ready. You can skip it.' :
    step===6 ? 'New setting, same question. What earns the reward?' :
    step===7 ? 'Both offers mention six. What does each one count?' :
    'Try one item from a pretest. Follow it through a sample pack. Nothing is saved.'
  const why = step===review && reviewKnown ? 'Fixed ratio. Each stamp takes exactly four checks.' :
    intervalItem ? 'Fixed interval. Time must pass, then a response is required.' :
    step===7 ? 'Six purchases is a fixed ratio. The second café requires time to pass and then a purchase. That’s a fixed interval.' :
    step===6 ? 'Fixed ratio. It takes eight purchases, whether Sam takes a week or a year.' :
    step===5 ? 'Fixed ratio (FR 5). Five responses earn each reinforcer.' :
    'Fixed ratio. The response count stays the same. The time can vary.'
  function move(n:number){
    setAnswer(''); setHint(false); setTyped(''); setStep(n)
    if(n===0) setBaseline('')
    focusStep(heading.current)
  }
  function choose(value:string){
    if(step===0){setBaseline(value); remember(value===ratio); move(1); return}
    if(step===1 && early && value===ratio && !hint)remember(true)
    setAnswer(value)
  }
  function respond(value:string){
    choose(value)
    if(step!==0) requestAnimationFrame(()=>heading.current?.parentElement?.querySelector<HTMLButtonElement>('button[data-forward]')?.focus({preventScroll:true}))
  }
  const principle=hint?'support':['baseline','adaptive','interspersal','support','fluency','acquisition','generalisation','generalisation'][step]
  const story=[
    'Try one definition without help. Your choice changes the next question in this example.',
    early?'The model gives fixed ratio another turn. One mistake might be a slip, so you get another chance.':'Your first answer raises the model’s estimate for fixed ratio. That gives fixed interval priority for the next question.',
    reviewKnown?'This is a brief return to a rule you identified. Full packs can draw on earlier sessions to find familiar terms.':'You’re practising a missed term again. In a full pack, review can also bring back terms you already know.',
    'The wording has changed and there’s no hint button. Can the definition alone guide your choice?',
    'Watch the choices disappear. There’s less to scan after each correct answer. A faster finish can reflect that smaller choice set as well as what you know.',
    'Now retrieve the term without a list of options. This step is optional.',
    'Now try a café loyalty scheme. Find the rule that still applies.',
    'Marginal differences is paused in packs. Try it here. Can you spot the detail that changes the rule?',
  ][step]
  return <PracticePair principles={principles} current={principle} story={hint?'An example and fewer choices give you a clue. A supported answer won’t count towards readiness.':story}>
    <aside className={s.example} aria-labelledby="example-title">
    <h2 id="example-title" ref={heading} tabIndex={-1}>{step+1} / 8 · {label}</h2>
    <div className={s.track} aria-hidden="true"><span style={{width:(step+1)*12.5+'%'}}/></div>
    {step===4 ? <MiniSprint next={()=>move(5)}/> : <>
    <div className={s.note}>{note}</div>
    <p>{question}</p>
    {step===teach && !answer && (hint
      ? <div className={s.note}>{early?'Imagine a machine that prints a coupon every three scans. What stays constant?':'Imagine a light that becomes available after 20 seconds. The next switch press turns it on.'} This answer is supported.</div>
      : <button className={s.help} onClick={()=>setHint(true)}>Example + fewer options</button>)}
    {!answer && step===5 && <form onSubmit={e=>{
      e.preventDefault()
      if(typed.trim()) respond(matchesSchedule(typed) ? ratio : 'miss')
    }}>
      <input aria-label="Schedule name or abbreviation" placeholder="Name or abbreviation" spellCheck={false} value={typed} onChange={e=>setTyped(e.target.value)} autoComplete="off" />
      <button className={s.next} disabled={!typed.trim()}>Check answer</button>
    </form>}
    {step!==5 && !answer && <div className={s.bank}>
      {options.map(o=><button key={o} onClick={()=>respond(o)}>{o}</button>)}
    </div>}
    <div role="status">
      {answer && <div className={s.feedback}><strong>{right?'Correct. ':'Not quite. '}</strong>{why}
        {step===teach && hint && ' Supported answers don’t count towards readiness.'}
        {step===7 && <p>You started with a definition. Now you can check a new offer by asking what has to happen before the next reward.</p>}
      </div>}
    </div>
    {step===7 && answer && <button className={s.next} onClick={next}>Try Bitesize →</button>}
    {answer && <button data-forward="" className={step===7?s.help:s.next} onClick={()=>move((step+1)%8)}>{step===7?'Try again ↻':'Continue →'}</button>}
    {step===5 && !answer && <button className={s.help} onClick={()=>move(6)}>Skip typing →</button>}
    </>}
    {step>0 && !(step===7 && answer) && <button className={s.help} onClick={()=>move(0)}>Start again</button>}
  </aside></PracticePair>
}

const sprintItems = [
  {prompt:'Food follows every tenth peck.', key:ratio},
  {prompt:'The first peck after 10 seconds earns food. Each delivery restarts the clock.', key:interval},
  {prompt:'Food follows a changing number of pecks, averaging ten.', key:bank[1]},
]

function MiniSprint({next}:{next:()=>void}){
  const [queue,update]=useState(sprintItems)
  const [elapsed,show]=useState(0)
  const [started,start]=useState<number|null>(null)
  const [misses,miss]=useState(0)
  const [pick,choose]=useState('')
  const current=queue[0]
  const correct=pick===current?.key
  useEffect(()=>{
    if(started===null || !current || (correct && queue.length===1))return
    const id=setInterval(()=>show(Math.floor((performance.now()-started)/1000)),200)
    return ()=>clearInterval(id)
  },[started,current,correct,queue.length])
  useEffect(()=>{
    if(!pick || !current)return
    const id=setTimeout(()=>{
      update(q=>correct?q.slice(1):[...q.slice(1),current])
      choose('')
    },correct?460:1050)
    return ()=>clearTimeout(id)
  },[pick,current,correct])
  function begin(){
    update(sprintItems); show(0); miss(0); start(performance.now())
  }
  if(started===null)return <>
    <p>Match three rules against the clock.</p>
    <div className={s.note}>A correct choice disappears. If you miss, the question comes back. One term will be left over.</div>
    <button className={s.next} onClick={begin}>Start mini-sprint →</button>
    <button className={s.help} onClick={next}>Skip sprint</button>
  </>
  if(!current)return <>
    <p>Three matches in {elapsed} seconds · {misses===0?'no misses':misses===1?'one miss':misses+' misses'}</p>
    <div className={s.note}>Fewer choices can make the last match quicker. In a full pack, aim for {OPTIONS_FLUENCY_AIM} correct per minute with no errors or help. This sample doesn’t count.</div>
    <button className={s.next} onClick={next}>Continue →</button>
    <button className={s.help} onClick={begin}>Try again</button>
  </>
  return <>
    <div className={s.note}>{3-queue.length} of 3 cleared · <span role="timer">{elapsed} s</span></div>
    <p aria-live="polite">{current.prompt} Which schedule fits?</p>
    <div className={s.board}>{bank.map(term=>term!==bank[3] && !queue.some(q=>q.key===term)
      ? <span key={term} className={s.empty} aria-hidden="true"/>
      : <button key={term} disabled={!!pick} className={term!==pick?'':correct?s.hit:s.miss}
        onClick={()=>{choose(term); if(term!==current.key)miss(misses+1)
          else if(queue.length===1)show(Math.ceil((performance.now()-started)/1000))}}>{term}</button>)}</div>
    <div role="status">{pick && (correct?'Correct.':queue.length===1?'Try again. '+(current.key===ratio?'Count the pecks.':current.key===interval?'Check the wait.':'The count varies.'):'Missed. This question will come back.')}</div>
    <button className={s.help} onClick={next}>Leave sprint</button>
  </>
}
