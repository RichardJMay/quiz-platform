'use client'

import { useRef, useState } from 'react'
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
function matchesSchedule(value:string){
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
  const [retry,setRetry] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const early = firstTarget(baseline===ratio)===ratio
  const teach = early ? 1 : 3
  const review = 2
  const stages = [
    ['Baseline','Reinforcement follows a set number of responses. Which schedule fits?'],
    early ? ['Build accuracy','Which schedule requires the same number of responses each time?'] : ['Build accuracy','After each reinforcer, 20 seconds must pass. The first response after that earns the next reinforcer. Which schedule fits?'],
    ['Review','The number of responses required varies around an average. Which schedule fits?'],
    [early ? 'Try without help' : 'Build accuracy','Reinforcement depends on completing a constant number of responses, however long they take.'],
    ['Choose the term','A pigeon gets food after every tenth key peck. Which term leaves the bank?'],
    ['Type the term · optional','A reinforcer follows every fifth response. Type the schedule name or its abbreviation.'],
    ['Terms in context','A café gives Sam a free coffee for every eight coffees bought. Sam now buys coffee there more often. Which schedule is this?'],
    ['Marginal differences','Which café still uses a fixed ratio, even though the number has changed?'],
  ]
  const choices = ['A free coffee after every six purchases.','A free coffee on the first purchase six days after the last reward.']
  const [label,question] = stages[step]
  const options = step===7 ? choices : step===teach && hint ? bank.slice(0,3) :
    step===4 ? [ratio,interval,'Variable ratio'] : step===6 ? [interval,bank[3],bank[1],ratio] : step===0 ? bank : [bank[3],ratio,interval,bank[1]]
  const intervalItem = step===1 && !early
  const target = intervalItem ? interval : step===review ? bank[1] : step===7 ? choices[0] : ratio
  const right = answer===target
  const note = step===1 ? (early
    ? 'You chose '+baseline.toLowerCase()+'. That wasn’t the match. This term comes back first. Try it with a hint.'
    : 'You got fixed ratio right. Try a different rule now. We’ll return to the first one after a review question.') :
    step===review ? 'A familiar term breaks up the harder work.' :
    step===teach ? 'Now revisit your baseline term. Try a hint if you need one.' :
    step===3 ? 'Here’s the same idea in different words. Look for the feature that stayed the same.' :
    step===4 ? 'Sprints open after baseline. Try one item here without a timer. In a pack, aim for '+OPTIONS_FLUENCY_AIM+' correct per minute without errors or help.' :
    step===5 ? 'In eligible packs, typing opens when all terms are ready. You can skip it.' :
    step===6 ? 'New setting, same question. What earns the reward?' :
    step===7 ? 'Both offers mention six. What does each one count?' :
    'Try one item from a pretest. Follow it through a sample pack. Nothing is saved.'
  const why = step===review ? 'Variable ratio. The count varies from one reinforcer to the next.' :
    intervalItem ? 'Fixed interval. Time must pass, then a response is required.' :
    step===7 ? 'Six purchases is a fixed ratio. The second café requires time to pass and then a purchase. That’s a fixed interval.' :
    step===6 ? 'Fixed ratio. It takes eight purchases, whether Sam takes a week or a year.' :
    step===4 ? 'Fixed ratio drops out of the bank. Ten pecks earn food every time.' :
    step===5 ? 'Fixed ratio (FR 5). Five responses earn each reinforcer.' :
    'Fixed ratio. The response count stays the same. The time can vary.'
  function move(n:number){
    setAnswer(''); setHint(false); setRetry(false); setTyped(''); setStep(n)
    if(n===0) setBaseline('')
    focusStep(heading.current)
  }
  function choose(value:string){
    if(step===0){setBaseline(value); move(1); return}
    if(step===4 && value!==target){setRetry(true); return}
    setAnswer(value)
  }
  function respond(value:string){
    choose(value)
    if(step!==0 && !(step===4 && value!==target)) requestAnimationFrame(()=>heading.current?.parentElement?.querySelector<HTMLButtonElement>('button[data-forward]')?.focus({preventScroll:true}))
  }
  const principle=hint?'support':['baseline','adaptive','interspersal','acquisition','fluency','acquisition','generalisation','generalisation'][step]
  const story=[
    'Try one definition without help. Your choice changes the next question in this example.',
    early?'The model gives the missed term another turn before moving on.':'A correct first answer makes room for a different term. The first one will come back later.',
    'A question about changing response counts separates two attempts at the original rule.',
    'The definition has changed wording. Try to recall the name before looking at the choices.',
    'Each correct match leaves fewer choices to scan. Some people may enjoy a sprint that gets easier as they go. This idea comes from research on preference for improving sequences.',
    'Now retrieve the term without a list of options. This step is optional.',
    'The setting has changed from a pigeon to a café. Find the rule that still applies.',
    'Both offers use the number six. Look for what differs between them.',
  ][step]
  return <PracticePair principles={principles} current={principle} story={hint?'A smaller choice set and a familiar example give you a clue. A supported answer won’t count towards readiness.':story}>
    <aside className={s.example} aria-labelledby="example-title">
    <h2 id="example-title" ref={heading} tabIndex={-1}>{step+1} / 8 · {label}</h2>
    <div className={s.track} aria-hidden="true"><span style={{width:(step+1)*12.5+'%'}}/></div>
    <div className={s.note}>{note}</div>
    <p>{question}</p>
    {step===teach && !answer && (hint
      ? <div className={s.note}>Imagine a pigeon getting food after every ten pecks. Count how many pecks it takes. This answer will be supported.</div>
      : <button className={s.help} onClick={()=>setHint(true)}>Example + fewer options</button>)}
    {!answer && step===5 && <form onSubmit={e=>{
      e.preventDefault()
      if(typed.trim()) respond(matchesSchedule(typed) ? ratio : 'miss')
    }}>
      <input aria-label="Schedule name or abbreviation" placeholder="Name or abbreviation" spellCheck={false} value={typed} onChange={e=>setTyped(e.target.value)} autoComplete="off" />
      <button className={s.next} disabled={!typed.trim()}>Check answer</button>
    </form>}
    {step!==5 && (!answer || step===4) && <div className={s.bank}>
      {options.filter(o=>!answer || o!==target).map(o=><button key={o} disabled={!!answer} onClick={()=>respond(o)}>{o}</button>)}
    </div>}
    <div role="status">
      {retry && !answer && <div className={s.note}>That term stays in the bank. Count the pecks. Try again.</div>}
      {answer && <div className={s.feedback}><strong>{right?'Correct. ':'Not quite. '}</strong>{why}
        {step===teach && hint && ' Supported answers don’t count towards readiness.'}
        {step===7 && <p>You started with a definition. Now you can check a new offer by asking what has to happen before the next reward.</p>}
      </div>}
    </div>
    {step===7 && answer && <button className={s.next} onClick={next}>Try Bitesize →</button>}
    {answer && <button data-forward="" className={step===7?s.help:s.next} onClick={()=>move((step+1)%8)}>{step===7?'Try again ↻':'Continue →'}</button>}
    {step===5 && !answer && <button className={s.help} onClick={()=>move(6)}>Skip typing →</button>}
    {step>0 && !(step===7 && answer) && <button className={s.help} onClick={()=>move(0)}>Start again</button>}
  </aside></PracticePair>
}
