'use client'

// BCBA coordinated practice 20261217
import { bcbaReviewChoices, bcbaQuestionOrder } from '@/lib/fluency-feedback'
import { sprintItems } from '@/lib/fluency-feedback'
import { useFluencyFeedback } from './FluencyFeedback'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { loadPathwayAttempts, nextAttemptContext, type AttemptContext } from '@/lib/pathway-client'
import { firstLetterPrompt, fluencyPurposeForDay } from '@/lib/learning-stage'
import { gradeTypedAnswer, type TypedTerm } from '@/lib/typed-answer'
import { OPTIONS_FLUENCY_AIM } from '@/lib/daily-progress'
import { savedSprintDays } from '../app/fluency-records'
import { PracticeFrame } from './PracticeFrame'
import './timed-sprint.css'

type Question = {id:string; question_text:string; correct_term_id:string}
type Answer = {question_id:string; selected_term_id:string|null; correct:boolean; hint_used:boolean; text?:string; target:string; given:string}
type Run = {questions:Question[]; terms:TypedTerm[]; context:AttemptContext; id:string}
type Result = {answers:Answer[]; milliseconds:number; correct:number; rate:number; supported:boolean}
type Props = {
  quiz:{id:string; title:string}
  user:{id:string; email?:string; user_metadata?:{full_name?:string}}
  mode:'choose'|'typed'; packId:string; back:string; adaptive:boolean
  checkTyping?:()=>Promise<boolean>
}

function clock(ms:number) {
  const seconds = Math.floor(ms/1000)
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
}
function speed(value:number) {
  // Never round a sub-criterion result up to the displayed aim.
  return (Math.floor(value*10)/10).toFixed(1)
}
function shuffle<T>(items:T[]) {
  const copy = items.slice()
  for (let i=copy.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1))
    ;[copy[i],copy[j]]=[copy[j],copy[i]]
  }
  return copy
}

export default function TimedSprint({quiz,user,mode,packId,back,adaptive,checkTyping}:Props) {
  const reports = useFluencyFeedback()
  const typed = mode === 'typed'
  const stage = typed ? 'Type the term' : 'Choose the term'
  const aim = typed ? 6 : OPTIONS_FLUENCY_AIM
  const chart = '/progress?id='+encodeURIComponent(packId)+'&chart='+mode
  const [phase,setPhase] = useState<'intro'|'loading'|'live'|'result'|'expired'>('intro')
  const [run,setRun] = useState<Run|null>(null)
  const [answers,setAnswers] = useState<Answer[]>([])
  const [elapsed,setElapsed] = useState(0)
  const [text,setText] = useState('')
  const [hint,setHint] = useState(false)
  const [used,setUsed] = useState(false)
  const [previous,setPrevious] = useState<number|null|undefined>(undefined)
  const [result,setResult] = useState<Result|null>(null)
  const [save,setSave] = useState<'pending'|'saved'|'partial'|'failed'>('pending')
  const [error,setError] = useState('')
  const [warning,setWarning] = useState(false)
  const started = useRef(0)
  const activity = useRef(0)
  const lock = useRef(false)
  const saving = useRef(false)
  const input = useRef<HTMLInputElement>(null)
  const last = answers.at(-1)
  const question = run?.questions[answers.length]
  const target = run?.terms.find(t => t.id === question?.correct_term_id)
  const score = answers.filter(a=>a.correct).length
  const name = user.user_metadata?.full_name || user.email?.split('@')[0] || 'Student'

  async function begin() {
    if (lock.current || saving.current) return
    lock.current=true
    setPhase('loading')
    setError('')
    try {
      const [history,terms,definitions,allowed] = await Promise.all([
        loadPathwayAttempts(user.id,quiz.id),
        supabase.from('active_quiz_terms').select('id,term_text').eq('quiz_id',quiz.id).order('created_at'),
        supabase.from('active_definition_questions').select('id,question_text,correct_term_id')
          .eq('quiz_id',quiz.id).eq('definition_variant',0).order('created_at'),
        typed ? checkTyping?.() : true,
      ])
      if (!allowed || terms.error || definitions.error) throw new Error('Unavailable pack')
      const bank = (terms.data || []) as TypedTerm[]
      const items = (definitions.data || []) as Question[]
      const keys = new Set(items.map(q=>q.correct_term_id))
      if (!bank.length || items.length !== bank.length || !bank.every(t=>keys.has(t.id))) throw new Error('Incomplete pack')
      const context=nextAttemptContext(history,user.id,quiz.id,adaptive)
      if (typed) {
        context.stage='fluency'
        context.purpose=fluencyPurposeForDay(history.attempts,context.learnerLocalDate)
      }
      if (context.stage !== 'fluency') throw new Error('Practice required')
      const id=window.crypto.randomUUID()
      if (adaptive) context.sessionId=id
      // Compare only like-for-like perfect, independent sprints from this quiz.
      const best=await supabase.from('quiz_attempts').select('fluency_rate')
        .eq('user_id',user.id).eq('quiz_id',quiz.id).eq('completed',true)
        .eq('independent',true).eq('assistance_used',false)
        .eq('total_questions',bank.length).eq('correct_answers',bank.length)
        .in('attempt_purpose',['fluency_probe','fluency_practice'])
        .or('hint_used_any.is.null,hint_used_any.eq.false')
        .or('fewer_options_used.is.null,fewer_options_used.eq.false')
        .gt('total_time_minutes',0).lte('total_time_minutes',30)
        .order('fluency_rate',{ascending:false,nullsFirst:false}).limit(1)
      if (best.error) setPrevious(undefined)
      else setPrevious(best.data?.[0]?.fluency_rate == null ? null : Number(best.data[0].fluency_rate))
      reports.clear()
      setRun({id,questions:typed?shuffle(items):bcbaQuestionOrder(bank,shuffle(items)),terms:shuffle(bank),context})
      started.current=0
      setResult(null);setElapsed(0);setAnswers([]);setHint(false);setUsed(false);setText('')
      setWarning(false);setPhase('live')
    } catch {
      setResult(null)
      setError('Couldn’t prepare the sprint. Check the pack map for access or try again.')
      setPhase('intro')
    } finally { lock.current=false }
  }

  useLayoutEffect(()=>{
    if (phase !== 'live') return
    if (!started.current) {
      window.scrollTo(0,0)
      started.current=activity.current=performance.now()
    }
    input.current?.focus({preventScroll:true})
    lock.current=false
  },[phase,answers.length])

  function expire() {
    lock.current=false
    setPhase('expired')
  }
  function active(now:number) {
    if (now-activity.current >= 300000 || now-started.current >= 1800000) {
      expire()
      return false
    }
    activity.current=now
    setWarning(false)
    return true
  }
  useEffect(()=>{
    if (phase!=='live') return
    const timer=setInterval(()=>{
      if (lock.current) return
      const now=performance.now()
      if (now-activity.current >= 300000 || now-started.current >= 1800000) return expire()
      setWarning(now-activity.current >= 270000)
      setElapsed(now-started.current)
    },250)
    return ()=>clearInterval(timer)
  },[phase])

  const [milestone,setMilestone] = useState<{runId:string; message:string} | null>(null)
  useEffect(() => {
    if (!run || !result || (save !== 'saved' && save !== 'partial') ||
        result.supported || result.correct !== result.answers.length || result.rate < aim) return
    let active = true
    const current = run
    async function checkProgress() {
      const [dates, access] = await Promise.allSettled([
        savedSprintDays(user.id, quiz.id, aim),
        typed ? null : supabase.rpc('context_practice_access',{p_quiz_id:quiz.id}),
      ])
      if (!active) return
      const open = access.status === 'fulfilled' && access.value?.data === true
      const days = dates.status === 'fulfilled' ? dates.value : []
      const status = !days.includes(current.context.learnerLocalDate)
        ? 'Check the pack map for your latest progress.'
        : days.length >= 2 ? (typed ? 'Typing mastered.' : 'Pack mastered.')+' Aim met on '+days.length+' different days.'
        : 'Aim met on one day. Repeat on another day to master '+(typed ? 'typing.' : 'the pack.')
      setMilestone({runId:current.id, message:status+(open ? ' Terms in context is open.' : '')})
    }
    void checkProgress()
    return () => { active = false }
  }, [run,result,save,aim,typed,user.id,quiz.id])

  async function persist(session:Run, finished:Result) {
    if (saving.current) return
    saving.current=true
    setSave('pending')
    const {context,terms,id}=session
    const {answers:rows,correct,rate,supported,milliseconds}=finished
    const removed=new Set(rows.filter(a=>a.correct).map(a=>a.selected_term_id))
    const record={
      user_id:user.id, user_email:user.email || 'anonymous',student_name:name, quiz_id:quiz.id,
      total_questions:rows.length, correct_answers:correct, accuracy_percentage:Math.round(correct*100/rows.length),
      fluency_rate:rate, total_time_minutes:milliseconds/60000,
      remaining_term_ids:terms.filter(t=>!removed.has(t.id)).map(t=>t.id),
      attempt_purpose:supported ? 'fluency_practice' : context.purpose,
      session_id:context.sessionId, learner_local_date:context.learnerLocalDate,
      response_mode:typed?'typed':'options', independent:!supported, assistance_used:supported,
      terminal_option_condition:true,hint_used_any:supported,fewer_options_used:false,completed:true,
    }
    let recorded=false
    try {
      if (adaptive) {
        const {data,error}=await supabase.rpc('save_options_timing_readiness',{
          p_attempt_id:id,p_attempt:record,p_responses:rows.map(a=>({
            question_id:a.question_id,selected_term_id:a.selected_term_id,hint_used:false,fewer_options_used:false,
          })),
        })
        if (error || !data?.saved) throw new Error('Timing not confirmed')
      } else {
        const attempt=await supabase.from('quiz_attempts').insert([{...record,id}])
        if (attempt.error) throw attempt.error
        recorded=true
        const details=await supabase.from('student_responses').insert(rows.map(a=>({
          user_id:user.id,student_name:name,question_id:a.question_id,selected_term_id:a.selected_term_id,
          is_correct:a.correct,hint_used:a.hint_used,...(typed ? {free_text:a.text} : {}),
        })))
        if (details.error) { setSave('partial'); return }
      }
      setSave('saved')
    } catch { setSave(recorded?'partial':'failed') }
    finally {saving.current=false}
  }

  function answer(choice?:TypedTerm) {
    const now=performance.now()
    if (!run || !question || !target || phase!=='live' || lock.current || (typed ? !text.trim() : !choice) || !active(now)) return
    lock.current=true
    const grade=typed ? gradeTypedAnswer(text,target.id,run.terms) : null
    const correct=grade ? grade.isCorrect : choice?.id===target.id
    const row:Answer={question_id:question.id,selected_term_id:grade?.matchedTermId ?? choice?.id ?? null,
      correct,hint_used:used,text:typed ? text : undefined,target:target.term_text,given:choice?.term_text ?? text}
    const next=[...answers,row]
    const ms=Math.max(1,now-started.current)
    setAnswers(next);setElapsed(ms);setText('');setUsed(false);setHint(false)
    if (next.length===run.questions.length) {
      const count=score+Number(correct)
      const final={answers:next,milliseconds:ms,correct:count,rate:count/(ms/60000),supported:next.some(a=>a.hint_used)}
      setResult(final);setPhase('result');lock.current=false
      void persist(run,final)
    }
  }

  const preparing = phase==='loading'
  if (phase==='intro'||(preparing && !result)||phase==='expired'||!run) return <PracticeFrame stage={stage} title={quiz.title} back={back}>
    <section className="pv-result sprint-intro">
      <h1>{phase==='expired' ? 'Sprint ended' : stage}</h1>
      {phase==='expired' && reports.review}
      {phase==='expired' && <p>The time limit was reached. No score was saved.</p>}
      <p>{typed ? 'Type each term and press Enter. Small, unambiguous spelling slips are accepted. Letter prompts turn the sprint into supported practice.' :
        'Select a term to submit it immediately. Correct terms disappear. Missed terms stay in the bank.'}</p>
      <p><strong>Aim for {aim} correct per minute, with no errors or help.</strong></p>
      <p>{typed ? 'Meet the typing aim on two different days. Typing is optional.' :
        'Meet the aim once to open available extra practice. Meet it on another day to master the pack.'}</p>
      <div className="pv-actions"><button className="pv-main sp-start" aria-busy={preparing} disabled={preparing} onClick={()=>void begin()}>
        Start sprint →</button>
        {adaptive && <Link href={'/quiz?id='+quiz.id+'&stage=accuracy'}>Build accuracy</Link>}
      </div>
      <p className="pv-note">The clock starts with the first definition. Leaving early discards the sprint.</p>
      {error && <p role="alert">{error}</p>}
    </section>
  </PracticeFrame>

  if (result) {
    const perfect=result.correct===answers.length && !result.supported
    const met=perfect && result.rate>=aim
    const confirmed=save==='saved' || save==='partial'
    const pb=confirmed && perfect && previous!==undefined && (previous===null || result.rate>previous)
    return <PracticeFrame stage={stage} title={quiz.title} back={back} busy={save==='pending'}>
      <section className="pv-result">
        {last && <div className="sp-final" role="status" data-good={last.correct}>
          {last.correct?'✓ Correct · ':'Correct term · '}{last.target}
        </div>}
        <h1>{result.supported?'Supported practice':met?'Aim reached':'Sprint complete'}</h1>
        <SprintStats ms={result.milliseconds} score={result.correct} count={answers.length} rate={result.rate}/>
        <p>{result.correct} of {answers.length} correct. {result.supported ? 'Try again without a letter prompt to meet the aim.' :
          met ? (milestone?.runId === run.id ? milestone.message : 'You met the '+aim+'/min aim.') :
          !perfect ? 'Review the missed terms below before trying again.' : 'Accuracy is there. Work towards '+aim+' correct per minute.'}</p>
        {previous!==undefined && (previous!==null || pb) && <p className="sp-best">
          {pb && previous!==null?'New personal best': 'Personal best'} · {speed(pb?result.rate:previous ?? 0)}/min
          <small>Perfect, unassisted sprints in this mode</small></p>}
        {reports.history(sprintItems(quiz.id,mode,run.questions,run.terms,answers))}
        {reports.review}
        <p role="status">{save==='pending'?'Saving sprint…':save==='failed'?'Save not confirmed. Check your progress before trying again.':
          save==='partial'?'Score saved. Individual answers couldn’t all be confirmed.':'Sprint saved.'}</p>
        <div className="pv-actions">
          {save==='failed' && adaptive && <button className="pv-main" onClick={()=>void persist(run,result)}>Retry saving</button>}
          {confirmed && <button className="pv-main sp-start" aria-busy={preparing} disabled={preparing} onClick={()=>void begin()}>Sprint again →</button>}
          {save!=='pending' && <Link href={chart}>View chart ↗</Link>}
          {save!=='pending' && <Link href={back}>Pack map</Link>}
        </div>
        {answers.filter(a=>!a.correct).map(a=><div className="sp-missed" key={a.question_id}>
          <span>{a.given}</span><strong> → {a.target}</strong></div>)}
      </section>
    </PracticeFrame>
  }

  const removed=new Set(answers.filter(a=>a.correct).map(a=>a.selected_term_id))
  const bcbaShown=typed?[]:bcbaReviewChoices(run.terms,run.terms.filter(t=>!removed.has(t.id)),question?.correct_term_id)
  return <PracticeFrame title={quiz.title} stage={stage} back={back} exit="Exit sprint" answered={answers.length} total={run.questions.length}>
    <SprintStats ms={elapsed} score={score} count={answers.length} rate={elapsed>0?score*60000/elapsed:0}/>
    {warning && <button className="pv-main" onClick={()=>active(performance.now())}>Still here? Continue sprint</button>}
    <h1 aria-live="polite">{question?.question_text}</h1>
    {question && reports.flag({quizId:quiz.id,mode,questionId:question.id,prompt:question.question_text,
      choices:bcbaShown.map(t=>t.term_text),
      example:typed && hint && target?firstLetterPrompt(target.term_text):null})}
    {typed ? <>
      <form className="sp-form" onSubmit={e=>{e.preventDefault();answer()}}>
        <input ref={input} aria-label="Matching term" placeholder="Type the matching term" value={text}
          spellCheck={false} autoCorrect="off" autoCapitalize="none" autoComplete="off"
          onKeyDown={e=>{if(e.key==='Enter' && (e.repeat || e.nativeEvent.isComposing)) e.preventDefault()}}
          onChange={e=>{if(active(performance.now())) setText(e.target.value)}}/>
        <button className="pv-main" disabled={!text.trim()}>Submit →</button>
      </form>
      {target && <div className="pv-help"><button aria-expanded={hint} onClick={()=>{
        if (active(performance.now())) {setHint(!hint);setUsed(true);input.current?.focus()}
      }}>{hint?'Hide letter prompt':'Show letter prompt'}</button>
      {hint && <strong>{firstLetterPrompt(target.term_text)}</strong>}</div>}
    </> : <div className="pv-bank sp-bank" role="group" aria-label="Choose a term">
      {run.terms.map(term=>{
        const gone=!bcbaShown.some(t=>t.id===term.id)
        const hit=last?.selected_term_id===term.id
        return <button key={term.id} disabled={gone} aria-hidden={gone} onClick={e=>{
          if (!gone && e.detail<=1) answer(term)
        }}>
          {term.term_text}
          {hit && last && <span key={answers.length} className={last.correct?'sp-pop':'sp-shake'} aria-hidden="true">{term.term_text}</span>}
        </button>
      })}
    </div>}
    <div className="sp-last" role="status">{last && <span key={answers.length} data-good={last.correct}>
      {last.correct?'✓ Correct · ':'Correct term · '}{last.target}</span>}</div>
  </PracticeFrame>
}

function SprintStats({ms,score,count,rate}:{ms:number;score:number;count:number;rate:number}) {
  return <div className="sp-stats">
    <span><b>{clock(ms)}</b> Elapsed</span>
    <span><b>{count?speed(rate):'–'}</b> Correct/min</span>
    <span><b>{count?Math.round(score*100/count)+'%':'–'}</b> Accuracy</span>
  </div>
}
