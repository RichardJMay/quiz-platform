'use client'

import Image from 'next/image'
import {useEffect,useRef,useState} from 'react'
import {useAuth} from '@/contexts/AuthContext'
import {supabase} from '@/lib/supabase'
import BattlePreview from './BattlePreview'
import {useProductAccess} from '@/components/useProductAccess'
import {duration,simulate,standings,type Round} from '../../lib/battle'
import {rivals,upcoming} from './roster'
import s from './page.module.css'

function Face({name,mood='neutral'}:{name:string;mood?:string}){
  return <Image unoptimized width={160} height={160} alt="" src={'/bl-battles/'+name+'-'+mood+'.svg'}/>
}
export default function Arena(){
  const {user}=useAuth()
  const {status,retry}=useProductAccess()
  const preview=status==='guest' || status==='preview'
  const [level,setLevel]=useState(0)
  const [notice,setNotice]=useState('')
  const soon=useRef<HTMLDialogElement>(null)
  const owner=user?.id
  const rival=rivals[level]
  const [wins,setWins]=useState<{owner:string;list:number[]}>()
  const beaten=owner && wins?.owner===owner?wins.list:[]
  const [game,setGame]=useState<{owner:string;level:number;round:Round}|null>(null)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const request=useRef<AbortController|null>(null)
  const storageKey=(id:string,n:number)=>'bl:battle:motivation:'+id+':'+n

  useEffect(()=>{
    setGame(null);setBusy(false);setError('')
    if(!owner){setWins(undefined);return}
    const refresh=()=>{
      try{setWins({owner,list:rivals.flatMap((_,i)=>localStorage.getItem(storageKey(owner,i))==='won'?[i]:[])})}
      catch{ /* The current tab still remembers victories. */ }
    }
    refresh()
    window.addEventListener('storage',refresh)
    return ()=>{request.current?.abort();window.removeEventListener('storage',refresh)}
  },[owner])
  function win(n:number){
    if(!owner)return
    setWins(prev=>({owner,list:Array.from(new Set([...(prev?.owner===owner?prev.list:[]),n]))}))
    try{localStorage.setItem(storageKey(owner,n),'won')}catch{ /* In-memory only. */ }
  }
  async function start(){
    if(!owner || status!=='member' || busy)return
    setBusy(true);setError('')
    request.current?.abort()
    const controller=new AbortController()
    request.current=controller
    const timeout=window.setTimeout(()=>controller.abort(),20000)
    try{
      const {data:{session}}=await supabase.auth.getSession()
      if(!session || session.user.id!==owner)throw Error()
      const response=await fetch('/battles/round?level='+level,{
        method:'POST',headers:{Authorization:'Bearer '+session.access_token},
        cache:'no-store',redirect:'error',signal:controller.signal
      })
      if(request.current!==controller || controller.signal.aborted)return
      if(response.status===403){retry();return}
      if(response.status===401)return setError('Please sign in again to play.')
      if(!response.ok)throw Error()
      const payload=await response.json()
      if(payload.owner!==owner || payload.round?.questions?.length!==10)throw Error()
      if(request.current===controller && !controller.signal.aborted)setGame({owner,level,round:payload.round})
    }catch{
      if(request.current===controller)setError('Couldn’t load the round. Check your connection and try again.')
    }finally{
      clearTimeout(timeout)
      if(request.current===controller)setBusy(false)
    }
  }
  return <main className={s.arena}>
    <div className={s.banner}>
      <div><h1 className="bl-section-title">Battles</h1><p>Ten questions. One minute. Beat your opponent on accuracy and speed.</p></div>
      <a href="/how-it-works#battles">How to play ↗</a>
    </div>
    {preview && <a className={s.mystery} href="/challenge">
      <Image src="/bl-battles/mystery.svg" unoptimized alt="" width={88} height={88}/>
      <span><strong>Try a free battle</strong><small>Mystery opponent · No login needed</small></span>
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M3 12h18m-8-8 8 8-8 8"/>
      </svg>
    </a>}
    {preview ? <BattlePreview/> : <>
    <section aria-label="Motivating Operations" className={s.feature}>
      <div className={s.topic}>
        <span className={s.kicker}>Concepts and principles</span>
        <h2>Motivating Operations</h2>
        {status==='member' && <>
          <p>{beaten.length} of 4 opponents beaten</p>
          <div className={s.meter}>{rivals.map((r,i)=><i key={r.name} data-won={beaten.includes(i)}/>)}</div>
        </>}
      </div>
      <div className={s.pick}>
        <div className={s.lineup} role="group" aria-label="Choose a simulated opponent">
          {rivals.map((r,i)=>{
            const won=status==='member' && beaten.includes(i)
            return <button key={r.name} aria-pressed={level===i} disabled={busy}
              onClick={()=>{setLevel(i);setError('')}} data-won={won}
              aria-label={r.name+', '+r.rank+', level '+(i+1)+(won?', beaten':'')}>
              <span className={s.bars} aria-hidden="true">{rivals.map((_,j)=><i key={j} data-on={j<=i}/>)}</span>
              <Face name={r.name} mood={won?'lose':'neutral'}/>
              <strong>{r.name}</strong><small>{won?'✓ Beaten':r.rank}</small>
            </button>
          })}
        </div>
        <div className={s.challenge}>
          <div aria-live="polite"><b>Level {level+1} · {rival.name}</b><p>{rival.focus}</p></div>
          {status==='error' ? <button type="button" className={s.action} onClick={retry}>Try again</button> :
            <button type="button" className={s.action} onClick={start} disabled={status!=='member'||busy}>
              {status==='checking'?'Checking access…':busy?'Preparing…':beaten.includes(level)?'Rematch →':'Start battle →'}
            </button>}
        </div>
        {status==='error' && <p role="alert">We couldn’t check your access. Check your connection and try again.</p>}
        {error && <p role="alert">{error}</p>}
      </div>
    </section>
    <p className={s.hint}>Choose a simulated opponent. Correct answers disappear. Missed choices stay in play. Wins are saved in this browser for your account.</p>
    <h2 className={s.next}>Coming soon</h2>
    <section aria-label="Upcoming battles">
      {upcoming.map(team=><button key={team.id} className={s.row} aria-haspopup="dialog"
        onClick={()=>{setNotice(team.name);soon.current?.showModal()}}>
        <span><small>{team.area}</small><strong>{team.name}</strong></span>
        <span className={s.team}>
          <Image unoptimized width={736} height={160} alt="" src={'/bl-battles/team-'+team.id+'.svg'}/>
          <span>{team.team.map(name=><span key={name}>{name}</span>)}</span>
        </span>
      </button>)}
    </section>
    <dialog ref={soon} aria-label="Coming soon"><h2>{notice}</h2><p>Coming soon</p>
      <button className="launch" onClick={()=>soon.current?.close()}>Back to battles</button>
    </dialog>
    </>}
    {game && status==='member' && owner===game.owner && <Match round={game.round} level={game.level}
      win={win} close={()=>setGame(null)} rematch={()=>{setGame(null);void start()}}/>}
  </main>
}

function Match({round,level,win,close,rematch}:{round:Round;level:number;win:(i:number)=>void;close:()=>void;rematch:()=>void}){
  const ref=useRef<HTMLDialogElement>(null)
  const start=useRef(0)
  const [count,setCount]=useState(3)
  const [bot]=useState(()=>simulate(rivals[level]))
  const [answers,setAnswers]=useState<string[]>([])
  const [elapsed,setElapsed]=useState(0)
  const [quit,setQuit]=useState(false)
  const recorded=useRef(false)
  const current=useRef(0)
  const rival=rivals[level]
  const stats=standings(round,answers,bot,elapsed,quit)
  const ended=quit || stats.finished
  const question=round.questions[answers.length]
  const cleared=answers.filter((a,i)=>a===round.questions[i].term)
  const previous=round.questions[answers.length-1]
  useEffect(()=>{
    const dialog=ref.current!
    dialog.showModal()
    const readyAt=performance.now()+3000
    const intro=window.setInterval(()=>{
      const left=Math.ceil((readyAt-performance.now())/1000)
      if(left<=0)clearInterval(intro)
      setCount(Math.max(0,left))
    },50)
    return ()=>{clearInterval(intro);dialog.close()}
  },[])
  useEffect(()=>{
    if(ended){ref.current?.scrollTo(0,0);return}
    if(count)return
    start.current=performance.now()
    const tick=()=>setElapsed(Math.min(duration,performance.now()-start.current))
    const timer=window.setInterval(tick,100)
    document.addEventListener('visibilitychange',tick)
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick)}
  },[ended,count])
  useEffect(()=>{
    if(stats.won && !recorded.current){recorded.current=true;win(level)}
  },[stats.won,level,win])
  function choose(term:string){
    if(ended || current.current!==answers.length || cleared.includes(term))return
    const ms=Math.min(duration,performance.now()-start.current)
    setElapsed(ms)
    if(ms===duration)return
    current.current++
    setAnswers([...answers,term])
  }
  function stop(){
    if(count || ended){close();return}
    const ms=Math.min(duration,performance.now()-start.current)
    setElapsed(ms)
    if(ms<duration)setQuit(true)
  }
  const lead=stats.mine-stats.other
  return <dialog ref={ref} className={s.match} aria-label="Motivating Operations battle"
    onCancel={e=>{e.preventDefault();stop()}}>
    {count>0?<div className={s.ready}>
      <div className={s.subject}>Motivating Operations</div>
      <h2>Battle<svg aria-hidden="true" viewBox="0 0 62 100"><path d="M32 5H57L36 40H58L6 96L23 54H5Z" fill="#ffcf30" stroke="currentColor" strokeWidth="5" strokeLinejoin="round"/></svg>Arena</h2>
      <div className={s.rules}>10 questions &nbsp; · &nbsp; 60 seconds</div>
      <div className={s.deck} aria-hidden="true">{rivals.map((r,i)=>
        <div key={r.name} data-selected={i===level}>
          <div className={s.pic}><Face name={r.name}/><span>{'▮'.repeat(i+1)}</span></div>
          <div className={s.strip}>{r.name}<small>{r.rank}</small></div>
        </div>)}</div>
      <div className={s.getSet}><div>You <em>vs</em> {rival.name}<small>Get ready</small></div>
        <strong role="status"><span key={count}>{count}</span></strong></div>
      <button className={s.exit} onClick={stop}>Cancel</button>
    </div>:<div className={s.board}>
      <div className={s.scores}>
        <div data-ahead={lead>0}><b>You{lead>0?' · Lead':''}</b><strong>{stats.mine.toFixed(1)}</strong><small>{answers.length}/10 answered · {stats.correct} correct</small></div>
        <div data-ahead={lead<0}><b><Face name={rival.name} mood={!ended||quit?'neutral':stats.won?'lose':lead<0?'win':'neutral'}/>{rival.name} · {rival.rank}</b>
          <strong>{stats.other.toFixed(1)}</strong><small>{stats.opponentAnswers}/10 answered · {stats.theirs} correct</small></div>
      </div>
      {!ended?<><div className={s.clock}><b>{Math.ceil((duration-elapsed)/1000)}s</b>
        <span>{lead===0?'Tied':(lead>0?'You':rival.name)+' lead'+(lead<0?'s':'')+' +'+Math.abs(lead).toFixed(1)}</span></div>
        <div className={s.timeBar}><i style={{width:100*(1-elapsed/duration)+'%'}}/></div>
        <div className={s.panel}>
        <div className={s.prompt} aria-live="polite"><small>Question {answers.length+1} / 10 <b>{question.kind}</b></small><h2>{question.prompt}</h2></div>
        <div className={s.terms}>{round.options.map(term=>{
          const wrong=previous && answers.at(-1)===term && previous.term!==term
          return <button key={term} disabled={cleared.includes(term)} onClick={()=>choose(term)} data-wrong={!!wrong}>{term}</button>
        })}</div>
        <div role="status" className={s.feedback}>{!previous?'Choose the matching term.':answers.at(-1)===previous.term?'✓ Correct':'Missed · '+previous.term}</div>
        </div>
        <button className={s.exit} onClick={stop}>End battle</button>
      </>:<div className={s.results}>
        <button className={s.exit} onClick={stop}>Close ×</button>
        <h2>{quit?'Battle ended':stats.won?'Victory!':stats.mine===stats.other?'Draw!':rival.name+' wins'}</h2>
        <p>{quit?'You left this round early. No win recorded.':stats.correct+' of 10 correct in '+(elapsed/1000).toFixed(1)+' seconds. '+rival.name+' scored '+stats.other.toFixed(1)+' in '+(stats.rivalMs/1000).toFixed(1)+' seconds.'}</p>
        {!quit && <p>Accuracy carries most of the score. Speed adds a bonus. If you finish first, the game simulates the rest of your opponent’s minute.</p>}
        <div className={s.buttons}><button className={s.action} onClick={rematch}>Rematch →</button><button onClick={close}>Choose opponent</button></div>
        {answers.some((a,i)=>a!==round.questions[i].term) || (!quit && answers.length<10)?
          <details><summary>Review missed questions</summary>{round.questions.map((q,i)=>answers[i]===q.term || (quit&&!answers[i])?null:
            <div key={q.term}><b>{q.prompt}</b><p>{answers[i]?'You chose '+answers[i]+'.':'Unanswered.'}</p>
              <p><strong>{q.term}</strong> · {round.why[q.term]}</p></div>)}</details>:null}
      </div>}
    </div>}
  </dialog>
}
