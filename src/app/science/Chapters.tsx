'use client'

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import PracticePair, { focusStep } from './PracticePair'
import Walkthrough from './Walkthrough'
import Nia from './Nia'
import s from './page.module.css'

const sections = [
  ['Fluency','Can you recall it?', 'record'],
  ['Bitesize','How does it work?', 'reader'],
  ['Battles','Can you apply it under pressure?', 'keys'],
]
const lesson = [
  ['model','See the rule in action','Worked examples','First you get the answer and the reason. Operate the pigeon’s key yourself. Watch what earns food, including what happens if you wait without pecking.'],
  ['contrast','Change just one feature','Faultless communication','Keep the pigeon, key, food and number five the same. Change what the five refers to. This close contrast makes it easier to see which feature defines the schedule.'],
  ['fade','Take away the clues','Prompt fading','Start with a question that directs your attention to the important detail. Then choose without that clue. Finally, type the name with no choices on screen.'],
  ['directions','Turn the question around','Bidirectional practice','Sometimes you read a definition or a situation and name the schedule. Then we give you the name. Can you pick out its definition and find an example among close alternatives?'],
  ['repair','Get help when you need it','Corrective feedback','If you miss a question, we narrow the choice or show how to work it out. Then you try a fresh example. Getting it right with help is a step towards answering independently.'],
  ['variation','See what can change','Multiple examples and minimal contrasts','A new setting can hide a familiar rule. A familiar setting can hide a change in the rule. Look at what earns the reward in each case.'],
  ['transfer','Try a new case on your own','Conceptual generalisation','These two questions give you new situations without hints. Find an example first, then spot the one case that doesn’t fit. Your first answer shows how you apply the idea before feedback.'],
  ['read','Read a response record','Component practice','Practise finding the response that earns food under each rule separately. Count the pecks for a ratio. Check elapsed time for an interval.'],
  ['combine','Put the two skills together','Contingency adduction','Skills practised separately can come together to solve a new problem. Here you use the count and the clock to predict a single food delivery.'],
  ['exclude','Rule out a familiar answer','Responding by exclusion','A familiar term can help you work out a new one. A second question checks whether you can apply the new rule without seeing the two names.'],
]
const competition = [
  ['mixed','Switch between similar ideas','Interleaved retrieval practice','Three questions share five choices. A correct match clears a term. A missed choice stays available. Two extra choices mean you still need to read the final question carefully.'],
  ['feedback','Find the deciding detail','Discrimination training and corrective feedback','After each choice you’ll see which detail matters and why. Take as long as you like to read the explanation.'],
  ['challenge','Give yourself a reason to replay','Gamification and motivation','A short match gives you a score to beat. If you enjoy a race, turn on the clock. If the terms still feel similar, try it untimed. Either way, the explanations are the same.'],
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
      <p>Try the example <span className={s.wideCue}>on the left</span><span className={s.phoneCue}>below</span>. At each step, look for the matching yellow number <span className={s.wideCue}>on the right</span><span className={s.phoneCue}>beneath the activity</span> to see which teaching principle is at work and how it helps you learn.</p>
      <small>No sign-in needed. Nothing is saved.</small>
    </div>
    <div className={s.menu} role="group" aria-label="Choose an activity" ref={menu}>
      {sections.map(([name,question,image],i)=><button key={name} aria-pressed={tab===i} onClick={()=>go(i)}>
        <Image src={'/bl-home/'+image+'.webp'} width={144} height={96} alt="" unoptimized />
        <span><strong>{name}</strong><small>{question}</small></span>
      </button>)}
    </div>
    <div hidden={tab!==0}><Walkthrough principles={fluency} next={()=>go(1)}/></div>
    {tab===1 && <Chamber/>}
    {tab===2 && <Match next={()=>go(0)}/>}
  </>
}

const fr='Fixed ratio', fi='Fixed interval'
const checks=[
  {
    stage:'Guided choice', cue:'What does the number count? Look for responses or elapsed time.',
    prompts:['The pigeon gets food after every eight pecks. Which schedule is in effect?','Food follows every third peck. Which schedule is in effect?'],
    choices:[fi,fr], target:fr, why:'The count stays the same each time, even if the pigeon slows down.',
  },
  {
    stage:'Without a clue', cue:'',
    prompts:['Food follows the first peck once eight seconds have passed since the last delivery. Which schedule is in effect?','The first peck after a three-second interval earns food. The wait starts again at each delivery. Which schedule is in effect?'],
    choices:[fi,fr],target:fi,why:'A fixed time must pass. The first peck after that earns food.',
  },
  {
    stage:'Term → definition',cue:'',hint:'Which definition requires a constant number of responses?',
    prompts:['Which definition describes fixed ratio?','Which statement defines fixed ratio?'],
    choices:['Reinforcement follows a varying number of responses','Reinforcement follows a constant number of responses','Reinforcement follows the first response after a constant time'],
    other:['A set number of responses earns each reinforcer','The required response count varies across reinforcers','The first response after a set interval earns each reinforcer'],
    target:'Reinforcement follows a constant number of responses',why:'Ratio tells you to count responses. Fixed tells you that the required count stays the same.',
  },
  {
    stage:'Term → example',cue:'',hint:'Which rule counts pecks alone?',
    prompts:['Which rule is a fixed ratio?','Which rule is a fixed ratio?'],
    choices:['Food for the first peck after 6 seconds','Food after every 6 pecks','Food every 6 seconds, even without a peck'],
    other:['Food after every 9 pecks','Food every 9 seconds, even without a peck','Food for the first peck after 9 seconds'],
    target:'Food after every 6 pecks',why:'Only the response count determines delivery. Neither waiting alone nor waiting and then pecking meets that definition.',
  },
  {
    stage:'Definition → term',cue:'',typed:true,
    prompts:['Reinforcement follows a constant number of responses. Name the schedule.','The same response count is required for each reinforcer. Name the schedule.'],
    choices:[fr,fi],target:fr,why:'The requirement is a fixed count of responses.',
  },
  {
    stage:'Scenario → term',cue:'',paired:true,
    prompts:['A game awards a gem after every seven puzzles solved. Which schedule is this?','A different game awards a gem after every ten puzzles solved. Which schedule is this?'],
    choices:[fi,fr,'Fixed time'],target:fr,why:'The activity and reward have changed. The requirement is still a constant number of responses.',
  },
  {
    stage:'Close contrast',cue:'',
    prompts:['A game now awards a gem for the first puzzle solved after seven minutes have passed since the last gem. Which schedule is this?','A game gives a gem for the first puzzle solved after ten minutes have passed since the last gem. Which schedule is this?'],
    choices:[fi,fr,'Fixed time'],target:fi,why:'Time must pass and a response must follow. On fixed time, the reward would arrive even without a response.',
  },
  {
    stage:'Find the example',cue:'',hint:'Look for a purchase count that stays the same across rewards.',
    prompts:['Which café uses a fixed ratio?','Which laundry uses a fixed ratio?'],
    choices:['A free drink with the first purchase after six days','A free drink after a changing number of purchases averaging six','A free drink for every six purchases, however far apart'],
    other:['A free wash for every four paid washes, however far apart','A free wash with the first paid wash after four weeks','A free wash after a changing number of paid washes averaging four'],
    target:'A free drink for every six purchases, however far apart',otherTarget:0,
    why:'Only one offer requires the same number of purchases every time. An average can hide a changing requirement.',
  },
  {
    stage:'Find the non-example',cue:'',hint:'Two rules always count the same number of actions. Which one depends on time passing?',
    prompts:['Which bonus does NOT follow a fixed-ratio schedule?','Which token rule does NOT follow a fixed-ratio schedule?'],
    choices:['A bonus for packing five parcels, however long the batch takes','A bonus for the first parcel packed five minutes or more after the last bonus','A bonus for completing each batch of ten packed parcels'],
    other:['A token for each set of three laps, at any pace','A token on completing six laps, regardless of speed','A token for the first lap completed at least three minutes after the last token'],
    target:'A bonus for the first parcel packed five minutes or more after the last bonus',otherTarget:2,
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
    help(level);change(version);repeat(retest);start.current=performance.now()
    focusStep(title.current)
  }
  function peck(){
    if(delivered)return
    press(pecks+1)
    feed(time ? performance.now()-start.current>=5000 : pecks+1===5)
  }
  const count=checks.length+3
  if(step===count-1)return <Combination count={count} restart={()=>move(0)}/>
  const item=checks[Math.max(0,step-2)]
  const target=variant && item.other ? item.other[item.otherTarget ?? 0] : item.target
  const choices=variant && item.other ? item.other : item.choices
  // Keep the target and one close alternative when reinstating support.
  const foil=choices.find(x=>x!==target && !x.includes('even without'))
  const options=support ? choices.filter(x=>x===target || x===foil) : choices
  const right=answer===target
  const last=step===count-2
  const cue=item.hint ?? 'Does the rule count responses, or must time pass before a response can earn the reward?'
  function advance(){
    if(!right)move(step,Math.min(2,support+1),variant)
    else if(support)move(step,0,1-variant,true)
    else move(step+1,0,item.paired?variant:0)
  }
  const [principle,story]=[
    ['model','We name the schedule and show exactly how it works. You can watch the response count change before you have to identify the rule.'],
    ['contrast','Same pigeon, same food, same number five. Now five measures seconds. Try pecking early, then see what happens if you let the clock run out without pecking.'],
    ['fade','We’ve taken away the demonstration. Two choices and a question about the number help you find the important detail.'],
    ['fade','We’ve kept the two choices and removed the clue. Decide what the number measures this time.'],
    ['directions','So far you’ve named the schedule. Now the name is in the question. Choose the definition that goes with it.'],
    ['directions','The name stays in the question, but this time you choose a situation. Look closely at the three ways food could arrive.'],
    ['fade','The choices have gone. Can you produce the schedule name from its definition?'],
    ['variation','The pigeon has gone too. Look for the rule in a game where players solve puzzles to earn gems.'],
    ['variation','Same game, same reward. We’ve changed one requirement. Decide whether the previous name still fits.'],
    ['transfer','Here’s a situation you haven’t practised. Find an example without a clue or a model.'],
    ['transfer','Turn the task around once more. Two cases fit the definition. Find the one that falls outside it.'],
  ][step]
  const repair=step>=2 && (!!support || (!!answer && !right))
  const narration=repair ? (support===2?'Read the worked answer and its reason. A different example follows so you can try independently.':
    right?'You answered with help. Next you’ll try a different example on your own.':
    answer?'Check what you chose against the rule. On the next try, we’ll add support.':'Use the clue and compare two alternatives. If you need another try, we’ll show the answer and explain it.') :
    extra?'This is a new version of the item you practised with help. Try it now without the extra clue.':story
  return <PracticePair principles={lesson} current={repair?'repair':principle} story={narration}>
    <aside className={s.example} aria-label="Bitesize lesson">
    <h2 ref={title} tabIndex={-1}>{step+1} / {count} · {step<2 ? time?'Model the contrast':'Full support' : support===2?'Worked example':support?'With help':extra?'Try a fresh example':item.stage}</h2>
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
      {!answer && <>
        {support===2 ? <div className={s.note}><strong>{target}.</strong> {item.why}</div> :
          (support || (!extra && item.cue)) ? <div className={s.note}>{support?cue:item.cue}</div> : null}
        {item.typed && !support ? <form onSubmit={e=>{
          e.preventDefault()
          const key=typed.toLowerCase().replace(/[\s-]/g,'')
          if(typed.trim())respond(['fr','fixedratio'].includes(key) ? fr : typed.trim())
        }}>
          <input aria-label="Schedule name or abbreviation" autoComplete="off" placeholder="Name or abbreviation" value={typed} onChange={e=>write(e.target.value)}/>
          <button className={s.next} disabled={!typed.trim()}>Check answer</button>
        </form> : <div className={s.bank}>{options.map(x=><button key={x} onClick={()=>respond(x)}>{x}</button>)}</div>}
      </>}
      <div role="status">{answer && <div className={s.feedback}>
        {!right && <p>You chose “{answer}”.</p>}
        <strong>{right?'Correct. ':'Correct answer — '}{target}.</strong> {item.why}
        {support>0 && right && <p>Now try a different example without the extra help.</p>}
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

function Combination({count,restart}:{count:number;restart:()=>void}){
  const [phase,setPhase]=useState(0)
  const [pick,setPick]=useState<number|null>(null)
  const [retry,setRetry]=useState(false)
  const heading=useRef<HTMLHeadingElement>(null)
  useEffect(()=>{focusStep(heading.current)},[phase])
  const conjunctive=phase===2 || phase===3
  const naming=phase===4
  const times=[ratioPecks,intervalPecks,fast,slow,slow,fast][phase]
  const third=times[2]
  const afterWait=times.find(t=>t>=4)!
  const food=phase===0 ? third : phase===1 ? afterWait
    : conjunctive ? Math.max(third,afterWait) : Math.min(third,afterWait)
  const right=pick===(naming?1:food)
  const prompt=[
    'FR 3. Which peck earns food?',
    'FI 4 s. Which peck earns food?',
    'On a conjunctive FR 3 FI 4 s schedule, which peck earns reinforcement?',
    'Same conjunctive FR 3 FI 4 s schedule. Which peck earns reinforcement this time?',
    'The same pecks now earn food at 5 seconds instead of 7. Which schedule fits?',
    'On an alternative FR 3 FI 4 s schedule, which peck earns reinforcement?',
  ][phase]
  const story=[
    'First practise counting pecks on a timeline. Each dot is one peck. The numbers below the line show seconds since food.',
    'This time read the clock. Four seconds have to pass, but the pigeon still has to peck.',
    'You’ve practised counting pecks and reading the clock separately. Now use both skills to predict one food delivery.',
    'The rule stays the same. Only the timing of the pecks changes.',
    'You know what conjunctive means. Can you rule it out here? This is a chance to work out a new term by exclusion.',
    'A new pattern of pecks lets you check whether you can apply the alternative rule without choosing between two names.',
  ][phase]
  const success=[
    'The pecks came at 1, 2 and 4 seconds. The third peck earned food.',
    'Four seconds passed. The next peck came at 7 seconds.',
    'The third peck came at 3 seconds, before the four seconds were up. The peck at 6 seconds was the first to meet both requirements.',
    'At 5 seconds the wait was over, but the pigeon had pecked only twice. The third peck, at 7 seconds, met both requirements.',
    'On an alternative schedule, whichever requirement is met first earns reinforcement. The peck at 5 seconds met FI 4 s even though it was only the second peck.',
    'The third peck at 3 seconds met FR 3. That was enough to earn food. Under the conjunctive rule, the pigeon had to wait for the peck at 6 seconds.',
  ][phase]
  const feedback=[
    pick!==null && pick<4?'Count the pecks, not the seconds. You need three.':'The third peck has already happened by then.',
    'The four-second wait hasn’t finished. Find the first peck after it ends.',
    pick===3?'That’s the third peck. Have four seconds passed?':'Count the pecks so far. You need at least three, and four seconds must have passed.',
    pick===5?'Four seconds have passed. How many pecks have there been?':pick===8?'Both requirements were already met at an earlier peck. Which one?':'That’s only the first peck. Check the count and the clock.',
    'At 5 seconds the pigeon has pecked only twice. Could a conjunctive schedule deliver food before the third peck?',
    pick===6?'That peck meets the time requirement. Did an earlier peck meet the count requirement?':'Neither requirement has been met yet. Look for the first one the pigeon meets.',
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
      <h2 ref={heading} tabIndex={-1}>{count} / {count} · {['Count the pecks','Read the clock','Conjunctive 1 of 2','Conjunctive 2 of 2','Replay the same pecks','Check the rule'][phase]}</h2>
      <div className={s.track} aria-hidden="true"><span style={{width:'100%'}}/></div>
      {conjunctive && <div className={s.note}>On a conjunctive schedule, <strong>BOTH requirements</strong> must be met before reinforcement is delivered.</div>}
      <p>{prompt}</p>
      <div className={s.note}>{phase===0?'Food follows the third peck.':phase===1?'Food follows the first peck once four seconds have elapsed.':phase===2?'Count three pecks. Check that at least four seconds have passed.':phase===3?'Choose the first peck that meets both requirements.':naming?'The requirements are still FR 3 and FI 4 s. Only the rule has changed.':'Either requirement is enough.'}</div>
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
        : <button className={s.next} onClick={advance}>{['Read the clock','Combine the rules','Try another conjunctive example','Replay the same pecks','Try the alternative rule'][phase]} →</button>)}
      <button className={s.help} onClick={restart}>Start again</button>
    </aside>
  </PracticePair>
}

const rounds = [
  ['A pigeon earns food on every fifth peck, however long that takes.',0,'The same number of pecks earns food each time.'],
  ['A technician earns a token after 3 checks, then 7, then 5. The requirement keeps changing unpredictably.',1,'The average is five, but the required count changes.'],
  ['A pigeon pecks once a second and earns food on the fifth peck. When it pecks faster, only the first peck after five seconds earns food.',2,'The fifth peck was a coincidence. Five seconds must pass before a peck can earn food.'],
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
  const story=round<0?'You choose the pressure. Beat Nia’s score with or without the clock.':done?'A win measures this match. Try a new example tomorrow to see what you remember.':pick!==null?'Read the reason before moving on. The clock stops while you check the answer.':round===0?'Five terms share one board. Decide which rule applies to this case.':'A different rule may apply now. Correct matches have disappeared, but decoys and missed choices remain.'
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
      <div className={s.note}>Ask yourself what has to happen before the next reward. Does the rule count responses or require time to pass?</div>
      <button className={s.next} onClick={()=>begin(-1)}>Play again ↻</button>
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
