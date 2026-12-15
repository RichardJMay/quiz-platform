'use client'
import {useState,useEffect,useRef} from 'react'
import {betaMode} from '../../lib/beta'
import Waitlist from '../../components/auth/Waitlist'
import {readGhost} from './ghost'
import GhostShare from './GhostShare'
import Image from 'next/image'
import {duration,shuffleBattle,standings,type Round,type BotStep} from '../../lib/battle'
import {featuredProfiles,featuredRun,type Edition} from './promo'
import a from '../battles/page.module.css'
import s from './weekly.module.css'
import ScoreCard,{FriendScore} from './ScoreCard'

type Result={mine:number;other:number;correct:number;seconds:number;steps:BotStep[]}
type Progress={best:number|null;variant:number}
const empty:Progress={best:null,variant:0}
type Game={round:Round;bot:BotStep[];start:number;answers:string[];steps:BotStep[]}
const profiles=[
  {name:'Instagram',icon:<g fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.3"/><circle cx="17.6" cy="6.5" r="1.2" stroke="none" fill="currentColor"/></g>},
  {name:'Facebook',icon:<path d="M23 12a11 11 0 1 0-12.7 10.87v-7.7H7.5V12h2.8V9.58c0-2.74 1.63-4.25 4.13-4.25.8 0 1.7.1 2.45.22v2.7H15.5c-1.36 0-1.79.85-1.79 1.72V12h3.04l-.49 3.17h-2.55v7.7A11 11 0 0 0 23 12Z"/>},
  {name:'TikTok',icon:<path d="M13.1 2h3.6c.25 2.91 2.16 4.86 5.05 5.11v3.65a9.4 9.4 0 0 1-5.03-1.65v6.36a6.85 6.85 0 1 1-7.83-6.78v3.74a3.2 3.2 0 1 0 4.21 3.04Z"/>}
]
export function Masthead(){
  return <header className={s.mast}>
    <div className={s.logo} role="img" aria-label="BehaviorLingo">behavior<svg width="18" height="18" viewBox="0 0 100 100" aria-hidden="true"><path fill="#f7bf00" d="M36 0H64V36H100V64H64V100H36V64H0V36H36Z"/></svg>lingo</div>
    <div className={a.subject+' '+s.subtitle}>Battles</div>
  </header>
}
export function Social(){
  return <div className={s.channels}>
    <p>Follow for new battle alerts</p>
    <div>{profiles.map(({name,icon})=>{
      const art=<svg width="27" height="27" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{icon}</svg>
      return <span key={name} role="img" aria-label={name} title={name}>{art}</span>
    })}</div>
  </div>
}
function Arrow(){
  return <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12h17m-7-7 7 7-7 7"/></svg>
}
export default function Weekly({bank,week}:{bank:Edition;week:string}){
  const [joining,setJoining]=useState(false)
  const key='bl:weekly:'+week
  const [progress,setProgress]=useState<Progress>(empty)
  const [last,setLast]=useState<Result|null>(null)
  const [ready,setReady]=useState(false)
  const [memory,setMemory]=useState(false)
  const [game,setGame]=useState<Game|null>(null)
  const [now,setNow]=useState(0)
  const [optOut,setOptOut]=useState(false)
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')
  const [challenge,setChallenge]=useState<ReturnType<typeof readGhost>|undefined>(undefined)
  const ghost=Array.isArray(challenge)?challenge:null
  const rival=ghost?'Ghost':bank.name
  useEffect(()=>{
    setChallenge(readGhost(location.hash,week))
    // Reinitialise when opening a different challenge in the same tab.
    const reload=()=>location.reload()
    window.addEventListener('hashchange',reload)
    return ()=>window.removeEventListener('hashchange',reload)
  },[week])
  const done=useRef(false)
  const lastTap=useRef(0)
  const board=useRef<HTMLDivElement>(null)
  function read():Progress|undefined{
    try{
      const v=JSON.parse(localStorage.getItem(key)??'null')
      if(Array.isArray(v)){
        const scores=v.map(x=>x?.mine).filter(x=>Number.isFinite(x)&&x>=0&&x<=100)
        return {best:scores.length?Math.max(...scores):null,variant:v.length%3}
      }
      return v && [0,1,2].includes(v.variant) &&
        (v.best===null || (Number.isFinite(v.best)&&v.best>=0&&v.best<=100))?v:empty
    }catch{return undefined}
  }
  function save(next:Progress){
    setProgress(next)
    try{localStorage.setItem(key,JSON.stringify(next))}catch{setMemory(true)}
  }
  function count(event:string){
    if(ghost||optOut)return
    try{if(localStorage.getItem('bl:noWeeklyStats')==='yes')return}catch{}
    void fetch('/challenge/count',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',
      headers:{'Content-Type':'application/json'},keepalive:true,body:JSON.stringify({week,event})}).catch(()=>{})
  }
  useEffect(()=>{
    const initial=read()
    setProgress(initial??empty)
    setMemory(!initial)
    try{
      for(const id of Object.keys(localStorage))if(id.startsWith('bl:weekly:')&&id!==key)localStorage.removeItem(id)
      setOptOut(localStorage.getItem('bl:noWeeklyStats')==='yes')
    }catch{}
    setReady(true)
    const sync=()=>{const next=read();if(next)setProgress(next);try{setOptOut(localStorage.getItem('bl:noWeeklyStats')==='yes')}catch{}}
    window.addEventListener('storage',sync)
    return ()=>{window.removeEventListener('storage',sync)}
  },[key])
  useEffect(()=>{
    if(!game)return
    const tick=()=>setNow(Date.now())
    const timer=setInterval(tick,100)
    document.addEventListener('visibilitychange',tick)
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick)}
  },[game?.start])
  const ms=game?.steps.length===10?game.steps[9].at:game?Math.max(0,Math.min(duration,now-game.start)):0
  const stats=game?standings(game.round,game.answers,game.bot,ms):null
  useEffect(()=>{
    if(!game||!stats?.finished||done.current)return
    done.current=true
    const current=memory?progress:read()??progress
    setLast({mine:stats.mine,other:stats.other,correct:stats.correct,seconds:ms/1000,steps:game.steps})
    save({...current,best:Math.max(stats.mine,current.best??0,progress.best??0)})
    count(stats.won?'win':'finish')
    setGame(null)
    window.scrollTo(0,0)
  },[stats?.finished])
  function showFeaturedHome(){
    if(busy||game)return
    window.history.replaceState(window.history.state,'',location.pathname+location.search)
    setChallenge(null)
    setLast(null)
    setNotice('')
    window.scrollTo(0,0)
  }
  async function start(){
    if(busy||game||!ready)return
    setBusy(true)
    function launch(){
      const current=memory?progress:read()??progress
      const i=current.variant
      const round:Round={options:shuffleBattle([...bank.items.map(x=>x[0]),...bank.decoys]),
        questions:shuffleBattle(bank.items).map(x=>({term:x[0],prompt:x[i+1],kind:'Practice'})),why:{}}
      const time=Date.now()
      done.current=false
      save({...current,variant:(i+1)%3})
      setNotice('')
      setNow(time)
      setLast(null)
      setGame({round,bot:ghost??featuredRun(bank.name),start:time+3000,answers:[],steps:[]})
      count('start')
      window.scrollTo(0,0)
    }
    try{
      const response=await fetch('/challenge/current',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'})
      if(!response.ok)throw new Error()
      if((await response.json()).edition!==week){window.location.reload();return}
      if(navigator.locks)await navigator.locks.request(key,launch);else launch()}
    catch{setNotice('Couldn’t check the opponent. Please retry.')}
    finally{setBusy(false)}
  }
  const won=last&&last.mine>last.other
  const draw=last&&last.mine===last.other
  const mood=game||!last||draw?'neutral':won?'lose':'win'
  const best=progress.best
  const face=<Image unoptimized width={160} height={160} alt={rival} priority src={'/bl-battles/'+rival+'-'+mood+'.svg'}/>
  const countdown=game?Math.ceil((game.start-now)/1000):0
  const previous=game?.round.questions[game.answers.length-1]
  const answer=game?.answers.at(-1)
  const lead=stats?stats.mine-stats.other:0
  function choose(term:string){
    const at=Date.now()
    if(!game||at<game.start||at>=game.start+duration||at-lastTap.current<180||stats?.finished)return
    lastTap.current=at
    setNow(at)
    const step={at:at-game.start,correct:term===game.round.questions[game.answers.length].term}
    setGame({...game,answers:[...game.answers,term],steps:[...game.steps,step]})
  }
  const playing=game&&countdown<=0
  useEffect(()=>{if(playing)board.current?.focus()},[playing])
  // The server cannot see URL fragments. Never render a default rival before resolving one.
  if(challenge===undefined || !ready)return <div className={s.lobby} aria-busy="true"><div className={s.home}><Masthead/></div></div>
  return <div className={a.arena+' '+s.page+(playing?'':' '+s.lobby)}>
    {playing&&game&&stats?<div className={a.board+' '+s.play} ref={board} tabIndex={-1}>
      <div className={a.scores}>
        <div data-ahead={lead>0}><b>You</b><strong>{stats.mine.toFixed(1)}</strong><small>{game.answers.length}/10 answered · {stats.correct} correct</small></div>
        <div data-ahead={lead<0}><b>{face}{rival}</b><strong>{stats.other.toFixed(1)}</strong><small>{stats.opponentAnswers}/10 answered · {stats.theirs} correct</small></div>
      </div>
      <div className={a.clock}><b>{Math.ceil((duration-ms)/1000)}s</b><span>{best===null?'You vs '+rival:'Best '+best.toFixed(1)}</span></div>
      <div className={a.timeBar}><i style={{width:100*(1-ms/duration)+'%'}}/></div>
      {!stats.finished&&<div className={a.panel}>
        <div className={a.prompt} aria-live="polite"><small>{game.answers.length+1} / 10 <b>{!previous?'Choose the term':answer===previous.term?'✓ Correct':'Missed · '+previous.term}</b></small>
        <h2>{game.round.questions[game.answers.length].prompt}</h2></div>
        <div className={a.terms}>{game.round.options.map(term=><button key={term}
          disabled={game.answers.some((x,i)=>x===term&&x===game.round.questions[i].term)}
          data-wrong={term===answer&&term!==previous?.term} onClick={()=>choose(term)}>{term}</button>)}</div>
      </div>}
    </div>:<div className={a.ready+' '+s.home}>
      <Masthead/>
      <h1 aria-live="polite">{last?draw?'Draw!':won?'You win!':rival+' wins':ghost?'Can you beat my ghost?':'You vs '+rival}</h1>
      <div className={s.topic}>
        <div className={s.ghostInfo}>
          <span><b>Topic:</b> {bank.topic}</span>
          <span><b>Level:</b> {bank.level??bank.difficulty}</span>
        </div></div>
      <div className={s.card} data-lost={mood==='lose'}>
        <div className={a.pic}>{face}</div><div className={a.strip}>{rival}<small>{ghost?'Recorded run':featuredProfiles[bank.name].role}</small></div>
      </div>
      {!game&&!last&&typeof challenge==='string'&&<p>{challenge==='expired'?'That ghost has expired.':'That ghost link is invalid.'} Try the featured Battle below.</p>}
      {!game&&!ghost&&<FriendScore week={week} result={last}/>}
      {game?<div className={a.getSet}>Get ready<strong role="status"><span key={countdown}>{countdown}</span></strong></div>:
      <>{last?<><div className={s.score}>You {last.mine.toFixed(1)} · {rival} {last.other.toFixed(1)}</div>
        <p>{last.correct}/10 correct in {last.seconds.toFixed(1)}s</p></>:
        <p>10 questions · 60 seconds · Unlimited plays</p>}
        {best!==null&&<div className={s.record}>Personal best <b>{best.toFixed(1)}</b></div>}
        {last&&last.steps.length>0&&<GhostShare week={week} steps={last.steps}/>}
        <div className={last?s.resultButtons:undefined}>
          <button className={last?s.bestButton:s.go} onClick={()=>start()} disabled={busy}>
            {busy?'Getting ready…':last?'Beat My Best':best!==null?'Battle again':'Start battle'} {!last&&<Arrow/>}
          </button>
          {last&&<ScoreCard week={week} name={rival} topic={bank.topic} difficulty={ghost?'Ghost replay':bank.difficulty} result={last}/>}
        </div>
        {ghost&&<>
          <button type="button" className={s.go+' '+s.alternate} disabled={busy} onClick={showFeaturedHome}>Play {bank.name} Instead <Arrow/></button>
          <small className={s.alternateHint}>Beat this week’s challenge</small>
        </>}
        {notice&&<p>{notice}</p>}
        {memory&&<p>Storage unavailable. Your best lasts while this page stays open.</p>}
        <details className={s.details}><summary>How to play &amp; privacy</summary>
        <p><strong>How to play</strong><br/>Match each question to the correct term. Correct answers disappear from the answer bank. The more accurate and quicker you are, the higher your score.</p>
        <p><strong>Ghost Battles</strong><br/>Share your ghost to let friends compete against a replay of your performance. Your ghost reproduces when you answered and whether you were correct. Anyone with the link can play against your ghost until the featured Battle changes.</p>
        <p><strong>Your privacy</strong><br/>You don’t need an account to play. Your personal best is saved on this device. We don’t store your ghost on our servers.</p>
        <p>We collect optional, anonymous totals to understand how often the featured Battle is played, completed and won, and how often people visit BehaviorLingo+. These totals contain no individual scores, answers or player identifiers.</p>
        <p>Our hosting provider may keep technical request logs. <a href="/privacy">Privacy policy</a></p>
        <label><input type="checkbox" checked={optOut} onChange={e=>{setOptOut(e.target.checked);try{localStorage.setItem('bl:noWeeklyStats',e.target.checked?'yes':'no')}catch{}}}/> Skip optional statistics on this device</label></details>
      </>}
      {!game&&<footer className={s.footer}>
        {last&&<p className={s.enjoyed}>Enjoyed the battle?</p>}
        <a className={s.brand} href="/" onClick={()=>count('visit')}>Explore <strong>behavior<svg viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" d="M36 0H64V36H100V64H64V100H36V64H0V36H36Z"/></svg>lingo</strong> <Arrow/></a>
        {last&&betaMode&&<button type="button" className={s.joinBeta} onClick={()=>setJoining(true)}>Join the beta waitlist <Arrow/></button>}
        <Social/>
        {joining&&betaMode&&<Waitlist onClose={()=>setJoining(false)}/>}
      </footer>}
    </div>}
  </div>
}
