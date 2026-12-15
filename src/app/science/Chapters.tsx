'use client'

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import PracticePair, { focusStep } from './PracticePair'
import Walkthrough, { matchesSchedule } from './Walkthrough'
import Nia from './Nia'
import s from './page.module.css'

const sections = [
  ['Fluency','Can you recall it?', 'record'],
  ['Bitesize','How does it work?', 'reader'],
  ['Battles','Can you tell similar rules apart?', 'keys'],
]
const lesson = [
  ['model','See the rule in action','Modelling','First you get the answer and the reason. Operate the pigeon’s key yourself. Watch what earns food, then try a second rule with the same key.'],
  ['contrast','Change just one feature','Minimal contrasts in faultless communication','Keep the pigeon, key, food and number five the same. Change what the five refers to. Watch what happens if you wait without pecking. Later examples check that the rule still makes sense when the setting changes.'],
  ['fade','Take away the clues','Prompt fading','Start with a question that directs your attention to the important detail. Then choose without that clue. Finally, type the name with no choices on screen.'],
  ['directions','Turn the question around','Bidirectional practice','Sometimes you read a definition or a situation and name the schedule. Then we give you the name. Can you pick out its definition and find an example among close alternatives?'],
  ['variation','See what can change','Multiple examples and minimal contrasts','A new setting can hide a familiar rule. A familiar setting can hide a change in the rule. Look at what earns the reward in each case.'],
  ['transfer','Try a new case on your own','Conceptual generalisation','These two questions give you new situations without hints. Find an example first, then spot the one case that doesn’t fit. Your first answer gives an initial indication of how you apply the idea.'],
  ['read','Read a response record','Component practice','Practise finding the response that earns food under each rule separately. Count the pecks for a ratio. Check elapsed time for an interval.'],
  ['combine','Put the two skills together','Combining component skills','Skills practised separately can come together to solve a new problem. This example draws on contingency adduction. A correct answer could also come from following the verbal rule.'],
  ['exclude','Compare two schedules','A chance to respond by exclusion','Compare a record with the rules you know. A follow-up question asks you to predict a delivery instead of choosing a name.'],
  ['repair','Get help when you need it','Corrective feedback','If you miss a question, we narrow the choice or show how to work it out. Then you try a fresh example. Getting it right with help is a step towards answering independently.'],
]
const competition = [
  ['challenge','Give yourself a reason to replay','Gamification and motivation','A short match gives you a score to beat. If you enjoy a race, turn on the clock. If the terms still feel similar, try it untimed. Either way, the explanations are the same.'],
  ['mixed','Switch between similar ideas','Mixed discrimination practice','Three questions share five choices. A correct match clears a term. A missed choice stays available. Two extra choices mean you still need to read the final question carefully.'],
  ['feedback','Find the deciding detail','Discrimination training and corrective feedback','After each choice you’ll see which detail matters and why. Take as long as you like to read the explanation.'],
  ['reflection','Check what you can do tomorrow','Practice across days','Winning a match tells you how that round went. Come back to a pack on another day and check whether you can still pick out the right term without help.'],
]

const examples=['#example-fluency','#example-bitesize','#example-battles']

export default function Chapters({fluency}:{fluency:string[][]}){
  const [tab,setTab]=useState(0)
  const menu=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    function followGuide(){
      const i=examples.indexOf(window.location.hash)
      if(i<0)return
      setTab(i)
      menu.current?.scrollIntoView({block:'start'})
    }
    followGuide()
    window.addEventListener('hashchange',followGuide)
    return ()=>window.removeEventListener('hashchange',followGuide)
  },[])
  function go(i:number){
    if(examples.includes(window.location.hash)) window.history.replaceState(window.history.state,'',examples[i])
    setTab(i)
    const button=menu.current?.querySelectorAll('button')[i]
    button?.focus({preventScroll:true})
    menu.current?.scrollIntoView({block:'start'})
  }
  return <>
    <div className={s.invite}>
      <h2>See the science in action</h2>
      <p>Try the activity <span className={s.wideCue}>on the left</span><span className={s.phoneCue}>below</span>. Find the same yellow number <span className={s.wideCue}>on the right</span><span className={s.phoneCue}>beneath the activity</span> to see why each step matters.</p>
      <small>No sign-in needed. Nothing is saved.</small>
    </div>
    <div className={s.menu} role="group" aria-label="Choose an activity" ref={menu}>
      {sections.map(([name,question,image],i)=><button key={name} aria-pressed={tab===i} onClick={()=>go(i)}>
        <Image src={'/bl-home/'+image+'.webp'} width={144} height={96} alt="" unoptimized />
        <span><strong>{name}</strong><small>{question}</small></span>
      </button>)}
    </div>
    {tab===0 && <Walkthrough principles={fluency} next={()=>go(1)}/>}
    {tab===1 && <Chamber/>}
    {tab===2 && <Match next={()=>go(0)}/>}
  </>
}

const fr='Fixed ratio', fi='Fixed interval'
const checks=[
  {
    stage:'Guided choice', cue:'What does the number count? Look for responses or elapsed time.',
    prompts:['The pigeon gets food every eight pecks. One set took 12 seconds and the next took 20. Which schedule is in effect?','Food follows every third peck. The last three pecks took eight seconds. Which schedule is in effect?'],
    choices:[fi,fr], target:fr, why:'The count stays the same each time, even if the pigeon slows down.',
  },
  {
    stage:'Without a clue', cue:'',
    prompts:['Food follows the first peck at least eight seconds after the last delivery. This time that was peck number five. Which schedule is in effect?','After each delivery, three seconds must pass before a peck can earn food. This time the pigeon pecked twice during the wait and once just after. Which schedule is in effect?'],
    choices:[fi,fr],target:fi,why:'A set interval must pass. The first peck after that earns food.',
  },
  {
    stage:'Definition → term',cue:'',typed:true,
    prompts:['Reinforcement follows every fifth response. Name the schedule or give its abbreviation.','Each reinforcer requires five more responses, however long they take. Name the schedule.'],
    choices:[fr,fi],target:fr,why:'The requirement is a fixed count of responses.',
  },
  {
    stage:'Term → definition',cue:'',hint:'Which definition requires a constant number of responses?',
    prompts:['Which definition describes fixed ratio?','Which statement defines fixed ratio?'],
    choices:['Reinforcement follows a varying number of responses','Reinforcement follows a constant number of responses','Reinforcement follows the first response after a constant time'],
    other:['A set number of responses earns each reinforcer','The required response count varies across reinforcers','The first response after a set interval earns each reinforcer'],
    target:'Reinforcement follows a constant number of responses',why:'Ratio tells you to count responses. Fixed tells you that the required count stays the same.',
  },
  {
    stage:'Term → example',cue:'',hint:'Which rule needs both a wait and a peck after the wait?',
    prompts:['Which feeder uses a fixed interval?','Which rule is a fixed interval?'],
    choices:['Food when 6 seconds have passed since the last delivery and the pigeon pecks next','Food every 6 pecks, whether they take 4 or 10 seconds','An automatic feeder delivers food every 6 seconds, regardless of pecking'],
    other:['Food every 9 pecks, whether they take 5 or 12 seconds','A timer delivers food every 9 seconds, regardless of pecking','Food when 9 seconds have passed since the last delivery and the pigeon pecks next'],
    target:'Food when 6 seconds have passed since the last delivery and the pigeon pecks next',otherTarget:2,why:'Each delivery starts a new wait. Food becomes available when the wait ends, but the pigeon still has to peck.',
  },
  {
    stage:'Scenario → term',cue:'',paired:true,
    prompts:['A game awards a gem for every seven puzzles solved. The last set took four minutes. Which schedule is this?','A game awards a gem for every ten puzzles solved. The last set took six minutes. Which schedule is this?'],
    choices:[fi,fr,'Fixed time'],target:fr,why:'The activity and reward have changed. The requirement is still a constant number of responses.',
  },
  {
    stage:'Close contrast',cue:'',hint:'When the wait ends, does the gem arrive automatically or must you solve a puzzle?',
    prompts:['A game now awards a gem for the first puzzle solved after seven minutes have passed since the last gem. Which schedule is this?','A game gives a gem for the first puzzle solved after ten minutes have passed since the last gem. Which schedule is this?'],
    choices:[fi,fr,'Fixed time'],target:fi,why:'Time must pass and a response must follow. On fixed time, the reward would arrive even without a response.',
  },
  {
    stage:'Find the example',cue:'',hint:'What has to stay the same for every credit?',
    prompts:['Which photo club uses a fixed ratio?','Which recycling centre uses a fixed ratio?'],
    choices:['One credit for the first photo approved at least six days after the last credit','One credit after a changing number of approved photos averaging six','One credit for every six approved photos, even if that takes several days'],
    other:['One credit for every four bottles returned, even across several weeks','One credit for the first bottle returned at least four weeks after the last credit','One credit after a changing number of bottles averaging four'],
    target:'One credit for every six approved photos, even if that takes several days',otherTarget:0,
    why:'The same number earns each credit. An average can hide a changing count, and a waiting period makes the clock part of the rule.',
  },
  {
    stage:'Find the non-example',cue:'',hint:'Two rules each keep their own response count constant. Which one depends on time passing?',
    prompts:['Which bonus does NOT follow a fixed-ratio schedule?','Which token rule does NOT follow a fixed-ratio schedule?'],
    choices:['A bonus for every five parcels packed, even if it takes ten minutes','A bonus once five minutes have passed since the last bonus and the next parcel is packed','A bonus for completing each batch of ten packed parcels'],
    other:['A token for each set of three laps, at any pace','A token for every six laps, regardless of speed','A token for the first lap completed at least three minutes after the last token'],
    target:'A bonus once five minutes have passed since the last bonus and the next parcel is packed',otherTarget:2,
    why:'That’s fixed interval. The other two rules use different counts, but each count stays constant within its own rule.',
  },
]
function Chamber(){
  const [step,setStep]=useState(0)
  const [pecks,press]=useState(0)
  const [left,tick]=useState(5)
  const [delivered,feed]=useState(false)
  const [support,help]=useState(0)
  const [variant,change]=useState(0)
  const [typed,write]=useState('')
  const [answer,respond]=useState('')
  const [foil,keep]=useState('')
  const [extra,repeat]=useState(false)
  const start=useRef(0)
  const title=useRef<HTMLHeadingElement>(null)
  const time=step===1
  useEffect(()=>{
    if(!time || delivered)return
    const id=setInterval(()=>{
      const seconds=Math.max(0,Math.ceil(5-(performance.now()-start.current)/1000))
      tick(seconds)
      if(!seconds)clearInterval(id)
    },80)
    return ()=>clearInterval(id)
  },[time,delivered])
  function move(n:number,level=0,version=0,retest=false){
    setStep(n);press(0);feed(false);tick(5);write('');respond('')
    if(!level)keep('')
    help(level);change(version);repeat(retest);start.current=performance.now()
    focusStep(title.current)
  }
  function peck(){
    if(delivered)return
    press(pecks+1)
    feed(time ? performance.now()-start.current>=5000 : pecks+1===5)
  }
  const count=checks.length+2
  if(step===count)return <Combination restart={()=>move(0)}/>
  const item=checks[Math.max(0,step-2)]
  const target=variant && item.other ? item.other[item.otherTarget ?? 0] : item.target
  const choices=variant && item.other ? item.other : item.choices
  const options=support ? choices.filter(x=>x===target || x===foil) : choices
  const right=answer===target
  const last=step===count-1
  const cue=item.hint ?? 'Does the rule count responses, or must time pass before a response can earn the reward?'
  function advance(){
    if(!right){
      keep(choices.includes(answer)?answer:choices.find(x=>x!==target) || '')
      move(step,support+1,variant,extra)
    } else if(support && !extra)move(step,0,1-variant,true)
    else move(step+1,0,item.paired?variant:0)
  }
  const [principle,story]=[
    ['model','We name the schedule and show exactly how it works. You can watch the response count change before you have to identify the rule.'],
    ['contrast','Same pigeon, same food, same number five. Now five measures seconds. Try pecking early, then see what happens if you let the clock run out without pecking.'],
    ['fade','We’ve taken away the demonstration. Two choices and a question about the number help you find the important detail.'],
    ['fade','We’ve kept the two choices and removed the clue. Decide what the number measures this time.'],
    ['fade','The choices have gone. Can you produce the name from memory?'],
    ['directions','Now the name is in the question. Select its definition.'],
    ['directions','You’re given a different name. This time choose a situation that fits.'],
    ['variation','The setting changes again. Look for the rule in a game where players solve puzzles to earn gems.'],
    ['variation','Same game, same reward. We’ve changed one requirement. Decide whether the previous name still fits.'],
    ['transfer','Here’s a situation you haven’t practised. Find an example without a clue or a model.'],
    ['transfer','Turn the task around once more. Two cases fit the definition. Find the one that falls outside it.'],
  ][step]
  const repair=step>=2 && (!!support || extra || (!!answer && !right))
  const narration=support===2?'Read the answer and the reason. Notice which detail decides it.':
    answer && !right && support?'Look for the feature that distinguishes the two rules in the worked example.':
    answer && !right?'Compare your choice with the clue. You can try again before seeing the answer.':
    support && !answer?'Use the clue to compare the two answers.':
    support && right?'That answer was supported. Only an unaided attempt can show what you can do on your own.':
    extra?'The extra help has gone. Try a different version of the same task.':story
  return <PracticePair principles={lesson} current={repair?'repair':principle} story={narration}>
    <aside className={s.example} aria-label="Bitesize lesson">
    <h2 ref={title} tabIndex={-1}>{step+1} / {count} · {step<2 ? time?'Model the contrast':'Full support' : support===2?'Worked example':support?'With help':extra?'Try on your own':item.stage}</h2>
    <div className={s.track} aria-hidden="true"><span style={{width:100*(step+1)/count+'%'}}/></div>
    {step<2 ? <>
      <p>{time?'Fixed interval 5 seconds':'Fixed ratio 5'}</p>
      <div className={s.note}>{time?'Keep the five, but change what it measures. Food follows the first peck after five seconds. Early pecks don’t shorten the wait.':'Food follows every fifth peck. “Fixed” means the requirement stays the same. “Ratio” means we count responses. Tap five times at any speed.'}</div>
      <svg className={s.cage} viewBox="0 0 280 132" aria-hidden="true" stroke="#21221f" strokeWidth="2.3" strokeLinejoin="round" strokeLinecap="round">
        <path d="M7 123L9 8Q160 5 271 9L272 124Z" fill="#fffdf5"/>
        <path d="M218 10L220 122M9 114L218 115" fill="none"/>
        <circle cx="245" cy="43" r="17" fill="#ffce37"/><circle cx="245" cy="43" r="12" fill="none"/>
        <path d="M110 90l-5 21 12 2m15-22 3 21 10 1" fill="none"/>
        <g key={pecks} className={pecks?s.peck:undefined}>
          <path d="M26 99L88 62Q123 50 139 28C164 0 196 31 176 51C170 97 122 110 85 90L29 106Z" fill="#a5b6b1"/>
          <path d="M134 58Q90 49 64 89Q138 93 134 58Z" fill="#f3f1df"/>
          <path d="M89 68l9 18m4-22 8 18" strokeWidth="5"/>
          <circle cx="166" cy="34" r="3" fill="#222"/><path d="M181 36l16 7-17 4Z" fill="#ffce37"/>
        </g>
        <path d="M181 96h32l-4 18h-23Z" fill="#f4d46b"/>
        {delivered && <path d="M184 94q12-17 26 0Z" fill="#e9ae39"/>}
      </svg>

      <div role="status"><strong>{delivered?'Food delivered!':time ? left ? left+' s until food is available' : 'Time is up. Now peck for food.' : pecks+' of 5 pecks'}</strong></div>
      {time && pecks>0 && !delivered && <div className={s.note}>{pecks} early {pecks===1?'peck':'pecks'}. The clock keeps running.</div>}
      {!delivered ? <button className={s.next} onClick={peck}>Peck the key</button> : <>
        <div className={s.feedback}>{time?'The wait made food available. Your next peck delivered it.':'Your fifth peck delivered food. A pause would have changed the time, but the count would still be five.'}</div>
        <button className={s.next} onClick={()=>move(step+1)}>{time?'Try with a clue':'Change just one thing'} →</button>
      </>}
    </> : <>
      <p>{item.prompts[variant]}</p>
      {support===2 ? <>
        <div className={s.feedback}><strong>{target}.</strong> {item.why}</div>
        <button className={s.next} onClick={()=>extra?move(step+1,0,item.paired?variant:0):move(step,0,1-variant,true)}>{extra?'Continue':'Try on your own'} →</button>
      </> : !answer && <>
        {(support || (!extra && item.cue)) ? <div className={s.note}>{support?cue:item.cue}</div> : null}
        {item.typed && !support ? <form onSubmit={e=>{
          e.preventDefault()
          if(typed.trim())respond(matchesSchedule(typed) ? fr : typed.trim())
        }}>
          <input aria-label="Schedule name or abbreviation" autoComplete="off" placeholder="Name or abbreviation" value={typed} onChange={e=>write(e.target.value)}/>
          <button className={s.next} disabled={!typed.trim()}>Check answer</button>
        </form> : <div className={s.bank}>{options.map(x=><button key={x} onClick={()=>respond(x)}>{x}</button>)}</div>}
      </>}
      <div role="status">{answer && <div className={s.feedback}>
        {right ? <><strong>Correct. {target}.</strong> {item.why}</> :
          <><p>You chose “{answer}”.</p>{support?'Let’s work through the answer.':cue}</>}
        {support>0 && right && !extra && <p>Try another version without the clue.</p>}
      </div>}</div>
      {answer && (last && right && !support ? <button className={s.next} onClick={advance}>Combination challenge →</button> :
        <button className={s.next} onClick={advance}>{right?'Continue':support?'Show me how':'Try with help'} →</button>)}
    </>}
    {step>0 && <button className={s.help} onClick={()=>move(0)}>Start again</button>}
  </aside></PracticePair>
}

const ratioPecks=[1,2,4,6]
const intervalPecks=[1,2,3,7]
const fast=[1,2,3,6]
const slow=[1,5,7,8]
const labels=['Conjunctive','Alternative']

function RecordLine({times,food,caption,selected,onPick}:{
  times:number[];food?:number;caption:string;selected?:number;onPick?:(time:number)=>void
}){
  return <div className={s.record}>
    <div className={s.caption}>{caption}{food!==undefined && <strong>Food at {food} s</strong>}</div>
    <svg viewBox="0 0 288 58" aria-hidden="true">
      <path d="M16 30Q136 29 272 30" stroke="#38382e" strokeWidth="1.7" fill="none"/>
      {Array.from({length:9},(_,t)=><g key={t} transform={`translate(${16+32*t} 30)`}>
        <path d="M0 0v5" stroke="#777361"/>
        <text y="21" textAnchor="middle" fontSize="13" fill="#39382d">{t}</text>
        {times.includes(t) && <>
          <path d="M0 0v-12" stroke="#25261f" strokeWidth="2"/>
          {t===food ? <path d="M0-25l10 10-10 10-10-10Z" fill="#ffce31" stroke="#25261f" strokeWidth="2"/>
            : <circle cy="-15" r="5" fill="#25261f"/>}
          {selected===t && food!==t && <circle cy="-15" r="10" fill="none" stroke="#ae3e29" strokeWidth="2"/>}
        </>}
      </g>)}
    </svg>
    <span className={s.readout}>Pecks at {times.join(', ')} s</span>
    {onPick && <div className={s.seconds} role="group" aria-label="Choose the peck that earns food">
      {times.map(t=><button key={t} aria-pressed={selected===t} onClick={()=>onPick(t)}>{t} s</button>)}
    </div>}
  </div>
}

function Combination({restart}:{restart:()=>void}){
  const [phase,setPhase]=useState(0)
  const [pick,setPick]=useState<number|null>(null)
  const [retry,setRetry]=useState(false)
  const heading=useRef<HTMLHeadingElement>(null)
  useEffect(()=>{focusStep(heading.current)},[phase])
  const conjunctive=phase===2 || phase===3
  const naming=phase===4
  const times=[ratioPecks,intervalPecks,fast,slow,slow,[1,2,3,8]][phase]
  const third=times[2]
  const afterWait=times.find(t=>t>=4)!
  const food=phase===0 ? third : phase===1 ? afterWait
    : conjunctive ? Math.max(third,afterWait) : Math.min(third,afterWait)
  const right=pick===(naming?1:food)
  const prompt=[
    'Fixed ratio 3 (FR 3). Which peck earns food?',
    'Fixed interval 4 seconds (FI 4 s). Which peck earns food?',
    'On a conjunctive FR 3 FI 4 s schedule, which peck earns reinforcement?',
    'Same conjunctive FR 3 FI 4 s schedule. Which peck earns reinforcement this time?',
    'Food arrived at the marked peck. Which schedule fits this record?',
    'On an alternative FR 3 FI 4 s schedule, which peck earns reinforcement?',
  ][phase]
  const story=[
    'First practise counting pecks on a timeline. Each dot is one peck. The numbers below the line show seconds since food.',
    'This time read the clock. Four seconds have to pass, but the pigeon still has to peck.',
    'You’ve practised two skills separately. Can you work out the answer before seeing an explanation?',
    'The rule stays the same. This time the pecks are spaced differently. Does that change when food arrives?',
    'These are the same pecks you just saw. Can you use the timing of food to work out the schedule?',
    'You’ve chosen the name. Now predict when food arrives on a new record.',
  ][phase]
  const success=[
    'The pecks came at 1, 2 and 4 seconds. The third peck earned food.',
    'Four seconds passed. The next peck came at 7 seconds.',
    'Conjunctive means both requirements must be met. The third peck came at 3 seconds, before the four seconds were up. The peck at 6 seconds was the first to meet both requirements.',
    'At 5 seconds the wait was over, but the pigeon had pecked only twice. The third peck, at 7 seconds, met both requirements.',
    'On an alternative schedule, whichever requirement is met first earns reinforcement. The peck at 5 seconds met FI 4 s even though it was only the second peck.',
    'The third peck at 3 seconds met FR 3 before the interval ended. Either requirement earns food on an alternative schedule. A conjunctive schedule would have required the peck at 8 seconds.',
  ][phase]
  const feedback=[
    pick!==null && pick<4?'Count the pecks, not the seconds. You need three.':'The third peck has already happened by then.',
    'The four-second wait hasn’t finished. Find the first peck after it ends.',
    pick===3?'That’s the third peck. Have four seconds passed?':'Count the pecks so far. You need at least three, and four seconds must have passed.',
    pick===5?'Four seconds have passed. How many pecks have there been?':pick===8?'Both requirements were already met at an earlier peck. Which one?':'That’s only the first peck. Check the count and the clock.',
    'At 5 seconds the pigeon has pecked only twice. Could a conjunctive schedule deliver food before the third peck?',
    pick===8?'That peck meets the time requirement. Did an earlier peck meet the count requirement?':'Neither requirement has been met yet. Look for the first one the pigeon meets.',
  ][phase]
  function advance(){
    setPick(null)
    setRetry(false)
    setPhase(phase+1)
  }
  function choose(value:number){
    if(!right){
      if(pick!==null)setRetry(true)
      setPick(value)
    }
  }
  return <PracticePair principles={lesson} current={phase>=4?'exclude':conjunctive?'combine':'read'} story={story}>
    <aside className={s.example} aria-label="Combination challenge">
      <h2 ref={heading} tabIndex={-1}>Challenge {phase+1} of 6 · {['Count the pecks','Read the clock','Combine the rules','Try a second record','Name the schedule','Apply the rule'][phase]}</h2>
      <div className={s.track} aria-hidden="true"><span style={{width:(phase+1)/6*100+'%'}}/></div>
      {phase===2 && <div className={s.note}>Before you try this one, imagine a cinema that requires a ticket <strong>and</strong> ID. Having just one won’t get you in. That’s what <strong>conjunctive</strong> means.</div>}
      <p>{prompt}</p>
      <div className={s.note}>{phase===0?'Food follows the third peck. Choose its time below.':phase===1?'Food follows the first peck once four seconds have elapsed.':naming?'The requirements are FR 3 and FI 4 s. The diamond marks the first food delivery.':'Choose the earliest peck that earns food.'}</div>
      <div className={s.chart}>
        <div className={s.key}><span>● Peck</span><span><b aria-hidden="true">◆</b> Reinforced peck</span></div>
        <RecordLine caption="Seconds since last food"
          times={times} food={right||naming?food:undefined} selected={!naming?pick??undefined:undefined}
          onPick={naming||right?undefined:choose}/>
      </div>
      {naming && <div className={s.bank}>{labels.map((label,i)=>
        <button key={label} aria-pressed={pick===i} disabled={right} onClick={()=>choose(i)}>{label}</button>)}</div>}
      <div role="status">{pick!==null && <div className={s.feedback}>
        <strong>{right?(retry?'That’s it.':'Correct.'):'Try again.'}</strong> {right?success:feedback}
      </div>}</div>
      {right && (phase===5
        ? <a className={s.next} href="/bitesize">Browse Bitesize modules →</a>
        : <button className={s.next} onClick={advance}>{['Read the clock','Combine the rules','Try another conjunctive example','Name the schedule','Try the alternative rule'][phase]} →</button>)}
      <button className={s.help} onClick={restart}>Start again</button>
    </aside>
  </PracticePair>
}

const matches = [
  [
    ['At one peck per second, the fifth peck earns food. After a six-second pause, even the first peck earns food. Each delivery starts a five-second wait. Food never arrives without a peck. Which rule fits?',2,'The wait stays at five seconds. Food requires a peck after the wait, even if it’s only the first peck.'],
    ['A technician earns a token after 3 checks, then 7, then 5. The number of checks needed changes unpredictably.',1,'The average is five, but the required count changes.'],
    ['A pigeon earns food every five pecks. One set takes two seconds and the next takes nine.',0,'Five pecks earn food each time, however long they take.'],
  ],
  [
    ['After each token a new wait begins, sometimes 3 minutes, sometimes 7, sometimes 5. The first completed task after the wait earns a token.',3,'A task is required after the wait. The length of the wait varies.'],
    ['A printer awards a credit for every four posters printed. The first four take a minute, the next four take five minutes.',0,'The time changes. The count stays at four posters.'],
    ['At a feeder, a pigeon pecks twice in the first minute and six times in the second. Food arrives exactly every minute, including a minute when it never pecks.',4,'The clock delivers food on its own. No peck is required.'],
  ],
] as const
const names=['Fixed ratio','Variable ratio','Fixed interval','Variable interval','Fixed time']
function shuffledBank(){
  const order=names.map((_,i)=>i)
  for(let i=order.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    const temp=order[i]; order[i]=order[j]; order[j]=temp
  }
  return order
}

function Match({next}:{next:()=>void}){
  const [game,setGame]=useState(0)
  const rounds=matches[game]
  const [order,setOrder]=useState<number[]>([])
  const [cleared,clear]=useState<number[]>([])
  const [round,setRound]=useState(-1)
  const [timed,setTimed]=useState(false)
  const [left,setLeft]=useState(20)
  const [pick,setPick]=useState<number|null>(null)
  const [score,setScore]=useState(0)
  const deadline=useRef(0)
  const done=round===rounds.length
  const [prompt,correct,why]=rounds[round] ?? rounds[0]
  const title=useRef<HTMLHeadingElement>(null)
  function begin(n:number){
    if(n===-1)setGame(g=>(g+1)%matches.length)
    if(n===0){setScore(0);clear([]);setOrder(shuffledBank())}
    setPick(null);setLeft(20);setRound(n)
    deadline.current=performance.now()+20000
    focusStep(title.current)
  }
  useEffect(()=>{
    if(!timed || round<0 || done || pick!==null)return
    const id=setInterval(()=>{
      const remaining=Math.max(0,Math.ceil((deadline.current-performance.now())/1000))
      setLeft(remaining)
      if(!remaining){clearInterval(id);setPick(-1)}
    },100)
    return ()=>clearInterval(id)
  },[timed,round,pick,done])
  useEffect(()=>{
    if(pick===null || pick!==correct)return
    const id=setTimeout(()=>clear(old=>old.includes(correct)?old:[...old,correct]),420)
    return ()=>clearTimeout(id)
  },[pick,correct])
  function answer(i:number){
    if(pick!==null)return
    if(timed && performance.now()>=deadline.current){setPick(-1);return}
    setPick(i)
    if(i===correct)setScore(score+1)
  }
  const principle=done?'reflection':round<0?'challenge':pick===null?'mixed':'feedback'
  const story=round<0?'You choose the pressure. Beat Nia’s score with or without the clock.':done?'A win measures this match. Try a new example tomorrow to see what you remember.':pick!==null?'Read the reason before moving on. Take as long as you need.':round===0?'Five terms share one board. Decide which rule applies to this case.':cleared.length?'Each correct choice disappears. There are still two extra terms, so check the rule before choosing.':'All five terms are still available. A miss leaves the bank unchanged.'
  return <PracticePair principles={competition} current={principle} story={story}>
    <aside className={s.example} aria-label="Three-round battle">
    <h2 tabIndex={-1} ref={title}>Battles · {done?'Result':round<0?'Schedules':'Round '+(round+1)+' of 3'}</h2>
    <div className={s.duel}><Nia/><strong>{round<0?'You vs Nia':'You '+score+' · Nia 2'}</strong></div>
    {round<0 ? <>
      <p>Can you beat Nia’s score of two out of three?</p>
      <div className={s.note}>Nia is a simulated opponent. Five choices. Three questions. Each correct answer earns a point and clears that choice. Miss one and it stays in play.</div>
      <label className={s.clock}><input type="checkbox" checked={timed} onChange={e=>setTimed(e.target.checked)}/>20 seconds per round</label>
      <button className={s.next} onClick={()=>begin(0)}>Start battle →</button>
    </> : done ? <>
      <p>{score===3?'You beat Nia!':score===2?'It’s a draw.':'Nia wins this time.'}</p>
      <div className={s.note}>What matters here, a count or a wait? Does it stay the same? If time passes, is a response still needed?</div>
      <button className={s.next} onClick={()=>begin(-1)}>Try another match ↻</button>
      <button className={s.help} onClick={next}>Back to Fluency</button>
    </> : <>
      {timed && pick===null && <div role="timer" className={s.note}>{left} seconds left</div>}
      <p>{prompt}</p>
      <div className={s.board} aria-label="Answer bank" role="group">
        {order.map(k=>cleared.includes(k) ?
          <span key={k} className={s.empty} aria-hidden="true"/> :
          <button key={k} disabled={pick!==null} className={pick!==k?'':k===correct?s.hit:s.miss} onClick={()=>answer(k)}>
            {names[k]}{pick===k && (k===correct?' ✓':' ×')}
          </button>)}
      </div>
      <div role="status">{pick!==null && <div className={s.feedback}>
        <strong>{pick===-1?'Time’s up. ':pick===correct?'Correct. ':'Not quite. '}{names[correct]}.</strong> {why}
      </div>}</div>
      {pick!==null && <button className={s.next} onClick={()=>{if(pick===correct && !cleared.includes(correct))clear([...cleared,correct]);begin(round+1)}}>{round===2?'See result':'Next round'} →</button>}
    </>}
  </aside></PracticePair>
}
