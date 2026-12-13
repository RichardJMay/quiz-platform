'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { aimDays, calendarDay, OPTIONS_FLUENCY_AIM, showTrend } from '../../lib/daily-progress'
import { practiceSpans, sprintPoints, sprintWindow, size, type SprintPoint } from './sprint-window'
import type { ProgressAttempt } from './progress-records'
import type { AttemptRow, CelerationResult } from './celeration-model'
import { isEligible } from './celeration-model'
import bundle from './celeration-display-bundle.json'

const excluded = new Set(['157f465a-957c-46bf-b523-0b56134d5118','163bbf23-690b-4530-961d-c1d2edb702b2'])
const date = (iso:string) => new Date(iso+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
const rate = (n:number) => n>0 && n<0.1 ? '<0.1' : (Math.floor(n*10+1e-8)/10).toFixed(1)
const mark = (p:SprintPoint) => p.mastery ? 'Mastery earned' : p.met ? 'Aim met' :
  !p.independent ? 'Supported or unclassified' : p.dailyProbe ? 'First independent sprint' : 'Independent retry'
type Row = ProgressAttempt & { user_id: string }
type Props = { rows:Row[]; user:string; quiz:string; typed:boolean; open:boolean; teaching:string[] }

function useTrend(enabled:boolean, rows:AttemptRow[], learnerId:string, quizId:string) {
  const [result,setResult] = useState<CelerationResult | null | undefined>()
  useEffect(()=>{
    setResult(undefined)
    if (!enabled) return
    let worker:Worker | undefined
    try {
      worker = new Worker(new URL('./celeration.worker.ts', import.meta.url))
      worker.onmessage = event => {setResult(event.data.result ?? null);worker?.terminate()}
      worker.onerror = () => {setResult(null);worker?.terminate()}
      worker.postMessage({key:quizId, attempts:rows, learnerId, quizId})
    } catch {setResult(null);worker?.terminate()}
    return ()=>worker?.terminate()
  },[enabled,rows,learnerId,quizId])
  return enabled ? result : undefined
}

export default function SprintRecord({rows,user,quiz,typed,open,teaching}:Props) {
  const aim = typed ? 6 : OPTIONS_FLUENCY_AIM
  const [page,setPage] = useState(0)
  const [chosen,setChosen] = useState('')
  const [overlay,setOverlay] = useState(false)
  const records = useMemo(()=>rows.filter(r=>r.user_id===user && r.quiz_id===quiz),[rows,user,quiz])
  const points = useMemo(()=>sprintPoints(records,aim,excluded),[records,aim])
  const attempts = useMemo(():AttemptRow[]=>typed ? [] : records.map(r=>({
    attempt_id:r.id, learner_id:user, quiz_id:quiz, response_mode:'options',
    total_questions:Number(r.total_questions),correct_answers:Number(r.correct_answers),
    incorrect_answers:Number(r.total_questions)-Number(r.correct_answers),total_time_minutes:Number(r.total_time_minutes),
    completed_at:r.completed_at,completed:r.completed,independent:r.independent,assistance_used:r.assistance_used,
    hint_used_any:r.hint_used_any,fewer_options_used:r.fewer_options_used,attempt_purpose:r.attempt_purpose,
  })),[records,typed,user,quiz])
  const support = useMemo(()=>{
    const eligible=attempts.filter(isEligible)
    const usable=eligible.filter(a=>a.total_time_minutes*60/a.total_questions>bundle.speed.floorSecondsPerItem)
    const formatter = new Intl.DateTimeFormat('en-GB',{timeZone:bundle.timeZone})
    const london = (s:string)=>formatter.format(new Date(s))
    const dates = new Map(points.map(p=>[p.id,p.date]))
    return {days:new Set(usable.map(a=>london(a.completed_at))).size, skipped:eligible.length-usable.length,
      mismatch:usable.some(a=>!dates.has(a.attempt_id) || london(a.completed_at)!==london(dates.get(a.attempt_id)+'T12:00:00Z'))}
  },[attempts,points])
  const available = showTrend(support.days) && !support.mismatch
  const enabled = !typed && overlay && available
  const model = useTrend(enabled,attempts,user,quiz)
  const last = points.at(-1)
  const now = new Date()
  const today = calendarDay([now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-'))
  const away = last ? today-calendarDay(last.date) : 0
  const frame = useMemo(()=>sprintWindow(points,'Daily',page),[points,page])
  const {columns,older,newer,start,end} = frame
  const lastLabel=columns.filter(c=>c.label).at(-1)?.label ?? ''
  const period = !lastLabel ? 'No independent sprints' : start===end ? date(lastLabel)
    : date(columns[0].label).slice(0,columns[0].label.slice(0,4)===lastLabel.slice(0,4)?-5:undefined)+' – '+date(lastLabel)
  const visible = columns.flatMap(c=>c.points)
  const latest = visible.at(-1)
  const selected = visible.find(p=>p.id===chosen) ?? visible.find(p=>p.dailyProbe && p.date===latest?.date) ?? latest
  const index = visible.findIndex(p=>p===selected)
  const best = points.reduce<SprintPoint | undefined>((b,p)=>p.independent && !p.errors && (!b || p.correctRate>b.correctRate) ? p : b,undefined)
  const days = aimDays(records,aim)
  const mastery = points.find(p=>p.mastery)
  const go = (n:number) => {setPage(n);setChosen('')}
  function move(dir:number) {
    const next=visible[index+dir]
    if (next) { setChosen(next.id);return }
    const target=dir<0 ? older : newer
    if (target===undefined) return
    const across=sprintWindow(points,'Daily',target).columns.flatMap(c=>c.points)
    setPage(target)
    setChosen((dir<0 ? across.at(-1) : across[0])?.id ?? '')
  }
  const link = '/quiz?id='+encodeURIComponent(quiz)+(typed ? '' : '&stage=timing')
  const gaps = useMemo(()=>practiceSpans(points.map(p=>p.date)),[points])
  const gap = gaps.length>1 ? gaps[gaps.length-1].from-gaps[gaps.length-2].to-1 : 0
  const canDraw = model && practiceSpans(model.daily.map(d=>d.date)).some(s=>s.from<s.to && s.to>start && s.from<end && start<end)
  return <section className="pr-record" aria-label={typed?'Typed fluency':'Choice fluency'}>
    <div className="pr-status">
      <strong>{days.length>=2 ? typed?'Typing mastered':'Pack mastered' : days.length ? 'Aim met on one day' : 'Aim for '+aim+' correct/min'}</strong>
      <span>{days.length>=2 ? 'Earned '+date(days[1]) : days.length ? 'Meet it again on another day.' : 'Every answer correct, without help.'}</span>
    </div>
    {last && away>=size && <p className="pr-break">Last sprint on {date(last.date)}, {away} days ago. A fresh sprint will show how you’re doing today. Your earlier results are saved.</p>}
    {last && away<size && gap && gaps.at(-1)!.from>=start && older!==undefined && page===0 ?
      <p className="pr-break">You returned after {gap} days without a sprint in this pack. Use the left arrow above the chart to see earlier practice.</p> : null}
    {!points.length ? <div className="pr-empty"><p>{open ? 'Your chart will appear after your first sprint.' :
      typed ? 'Get every term ready to open optional typing practice.' : 'Start on the pack map to open your first sprint.'}</p></div> : <>
      <div className="pr-tools">
        <div className="pr-view"><strong>Daily fluency</strong></div>
        <div className="pr-pager">
          <button aria-label="Earlier results" disabled={older===undefined} onClick={()=>go(older!)}>←</button>
          <span aria-live="polite">{period}</span>
          <button aria-label="Later results" disabled={newer===undefined} onClick={()=>go(newer!)}>→</button>
        </div>
      </div>
      {page>0 && <button className="pr-jump" onClick={()=>go(0)}>Back to latest →</button>}
      <p className="pr-daily-note"><strong>Dark green</strong> shows your first sprint without help each day. <span>Light green</span> shows retries. The lines connect the first independent scores so you can compare days.</p>
      <div className="pr-key">
        <span><svg width="25" height="14" aria-hidden="true"><path d="M1 9Q11 7 24 5" stroke="#195d49" strokeWidth="2"/><circle cx="12" cy="7" r="4" fill="#195d49"/></svg>Correct</span>
        <span><svg width="25" height="14" aria-hidden="true"><path d="M1 5Q10 6 24 9M9 3l7 8m0-8-7 8" fill="none" stroke="#aa402f" strokeWidth="1.9" strokeLinecap="round"/></svg>Errors</span>
        <span><i/> Aim {aim}/min</span>
      </div>
      <Plot frame={frame} selected={selected} choose={setChosen} aim={aim} model={canDraw ? model : undefined} teaching={teaching}/>
      {selected && <div className="pr-detail">
        <button aria-label="Previous sprint" disabled={index<=0 && older===undefined} onClick={()=>move(-1)}>‹</button>
        <div aria-live="polite" aria-atomic="true">
          <strong>#{selected.number} · {date(selected.date)} · {selected.corrects}/{selected.corrects+selected.errors} correct</strong>
          <span>{rate(selected.correctRate)} correct/min · {rate(selected.errorRate)} errors/min</span>
          <small>{selected.dailyProbe ? 'First independent sprint' : selected.independent ? 'Independent retry' : 'Supported or unclassified'}
            {selected.met && ' · '+mark(selected)}</small>
        </div>
        <button aria-label="Next sprint" disabled={index>=visible.length-1 && newer===undefined} onClick={()=>move(1)}>›</button>
      </div>}
      <div className="pr-best">
        <span>Personal best · no errors or help{best && <small style={{display:'block'}}>{date(best.date)}</small>}</span><strong>{best ? rate(best.correctRate)+'/min' : '—'}</strong>
      </div>
      {!typed && <div className="pr-trend">
        <label><input type="checkbox" disabled={!available} checked={enabled} onChange={e=>setOverlay(e.target.checked)}/> Show trend for correct responses</label>
        <p role="status">{support.mismatch ? 'The model uses London dates that differ from this record. Only observed scores are shown.' :
          !available ? 'Available after five eligible practice days.' : !enabled ? 'Optional · uses your full practice history.' :
          model===undefined ? 'Calculating…' : !model ? 'Trend unavailable. Your scores are still visible.' :
          !canDraw ? 'No continuous trend for these dates. We leave long breaks blank.' : 'The dashed green line estimates correct responses per minute across eligible sprints, including retries. Shading shows the approximate 95% credible interval. Only recorded scores count towards mastery.'}</p>
        {support.skipped>0 && <p>{support.skipped} fast sprint{support.skipped===1?' is':'s are'} outside the model’s range. The scores still count.</p>}
      </div>}
      <details className="pr-guide"><summary>How to read this chart</summary>
        <p>Tap a column or use the arrows below the chart to inspect a sprint. The short bar marks one response in that sprint’s counting time. Zero counts have their own row below the log scale.</p>
        <p>Each daily page has room for 14 calendar days and begins with the first result in that window. The arrows skip empty fortnights.{!typed && ' The estimated trend leaves a gap after 14 full days without a sprint.'}</p>
        <p>The daily lines compare your first independent sprints before you repeat the task. Lighter crosses show errors on retries. Grey marks show supported or unclassified practice. Dotted lines span missing days. Tap a date again to cycle through its sprints. The gold ring marks the sprint that earned mastery.{!typed && ' Small triangles mark completed teaching sets on the daily chart.'}</p>
        <p>Meet the aim on two different days without help. A successful retry counts.{typed ? ' Typing is optional.' : ' The first success opens available application practice.'}</p>
        {mastery && <p>Mastery earned on attempt {mastery.number}.</p>}
      </details>
    </>}
    {open && <Link className="pr-primary" href={link}>{points.length?'Sprint again':'Start sprint'} →</Link>}
  </section>
}

function Plot({frame,selected,choose,aim,model,teaching}:{
  frame:ReturnType<typeof sprintWindow>;selected?:SprintPoint;choose:(id:string)=>void
  aim:number;model?:CelerationResult;teaching:string[]
}) {
  const {start,end,columns}=frame
  const id='trend'+useId().replace(/[^a-zA-Z0-9_-]/g,'')
  const ref=useRef<HTMLDivElement>(null)
  const [width,setWidth]=useState(340)
  useEffect(()=>{
    const box=ref.current
    if (!box) return
    const measure=()=>setWidth(Math.max(240,Math.round(box.clientWidth)))
    measure()
    const observer=new ResizeObserver(measure)
    observer.observe(box)
    return ()=>observer.disconnect()
  },[])
  const left=39, right=width-9, step=(right-left)/size, top=37, bottom=width<500?238:282, zero=bottom+23, axis=zero+12
  const x=(i:number)=>left+(i+.5)*step
  const visible=columns.flatMap(c=>c.points)
  const rates=visible.flatMap(p=>[p.correctRate,p.errorRate,p.recordFloor]).filter(r=>r>0)
  const min=rates.reduce((n,v)=>Math.min(n,v),.1)
  const max=rates.reduce((n,v)=>Math.max(n,v),30)
  const low=10**Math.floor(Math.log10(min))
  const high=max<=30 ? 30 : 10**Math.ceil(Math.log10(max))
  const y=(v:number)=>v===0 ? zero : bottom-(bottom-top)*Math.log(v/low)/Math.log(high/low)
  const ticks:number[]=[]
  for(let unit=low;unit<=high;unit*=10) for(const k of [1,2,5]) if(unit*k<=high) ticks.push(unit*k)
  if(high===30) ticks.push(30)
  const months=columns.flatMap((c,i)=>c.label && (i===0 || c.label.endsWith('-01')) ?
    [{i,name:date(c.label).split(' ')[1]}] : [])
  const spans=model ? practiceSpans(model.daily.map(d=>d.date)).filter(s=>s.from<s.to) : []
  const correctTrend=()=>{
    if(!model) return null
    const offset=calendarDay(model.originDate)-start
    const coords=(q:number)=>model.trend.map(p=>x(p.dayIndex+offset)+','+y(p.corrects[q]))
    return <g clipPath={'url(#'+id+')'}>
      <polygon points={[...coords(0),...coords(2).reverse()].join(' ')} fill="#176048" opacity=".09"/>
      <polyline points={coords(1).join(' ')} stroke="#176048" strokeWidth="1.6" strokeDasharray="6 5" opacity=".72" fill="none"/>
    </g>
  }
  // Keep the recorded endpoints exact. The two pen edges vary slightly in weight.
  function trace(key:'correctRate'|'errorRate',ink:string) {
    let previous:{p:SprintPoint;i:number} | undefined
    return columns.map(({points},i)=>{
      const p=points.find(point=>point.dailyProbe)
      if (!p) return null
      const prev=previous
      previous={p,i}
      if (!prev) return null
      const a=x(prev.i), b=x(i), u=y(prev.p[key]), v=y(p[key])
      const dx=b-a, dy=v-u, length=Math.hypot(dx,dy)
      const nx=-dy/length, ny=dx/length
      const bend=(i%2 ? .32 : -.32)
      const control=(t:number,d:number)=>(a+t*dx+d*nx)+','+(u+t*dy+d*ny)
      const muted=!prev.p.independent || !p.independent
      if (i-prev.i>1 || muted) return <path key={i} d={`M${a},${u} L${b},${v}`} fill="none"
        stroke={ink} strokeWidth="1.6" strokeLinecap="round" strokeDasharray="1 4" opacity={muted ? .36 : .72}/>
      return <path key={i} d={`M${a},${u} C${control(.28,1.4+bend)} ${control(.69,1.1-bend)} ${b},${v} C${control(.68,-1.35-bend)} ${control(.28,-1.15+bend)} ${a},${u}Z`}
        fill={ink} stroke={ink} strokeWidth=".55" strokeLinejoin="round"/>
    })
  }
  return <div ref={ref} className="pr-plot">
    <svg viewBox={'0 0 '+width+' '+(axis+66)} role="img" aria-label="Correct and incorrect responses per minute by date. Use the sprint buttons below to read each value."
      onClick={event=>{
        const svg=event.currentTarget.getBoundingClientRect()
        const i=Math.floor(((event.clientX-svg.left)*width/svg.width-left)/step)
        const runs=columns[i]?.points
        if(!runs?.length) return
        const current=runs.findIndex(p=>p===selected)
        choose((current<0 ? runs.find(p=>p.dailyProbe) ?? runs[0] : runs[(current+1)%runs.length]).id)
      }}>
      <defs><clipPath id={id}>{spans.map(s=>{
        const from=Math.max(0,s.from-start), to=Math.min(end-start,s.to-start)
        return to>from ? <rect key={s.from} x={x(from)} y={top} width={step*(to-from)} height={bottom-top}/> : null
      })}</clipPath></defs>
      <text x={left-3} y={15} className="pr-axis-name">Responses per minute</text>
      {columns.map((col,i)=><g key={i}>
        {col.points.some(p=>p===selected) && <rect x={x(i)-step/2+1} y={top-5} width={step-2} height={axis-top+4} rx="4" fill="#fff1bd"/>}
        <path d={`M${x(i)} ${top}V${bottom}`} stroke="#d5d3c9" strokeDasharray="1 4" strokeLinecap="round"/>
        <path d={`M${x(i)} ${axis}v4`} stroke="#23251f" strokeWidth="1.25"/>
        {col.label && teaching.includes(col.label) && <path transform={'translate('+x(i)+' 24)'} d="M-4 0H4L0 7Z" fill="#514434"/>}
        {col.label &&
          <text x={x(i)} y={axis+18} textAnchor="middle">{col.label.slice(-2)}</text>}
      </g>)}
      {ticks.map(v=><g key={v}>
        <path d={`M${left} ${y(v)}H${right}`} stroke={Number.isInteger(Math.log10(v))?'#c7c6ba':'#e7e5dd'}/>
        <path d={`M${left-4} ${y(v)}h4`} stroke="#23251f" strokeWidth="1.25"/>
        {(high<=100 || Number.isInteger(Math.log10(v))) && <text x={left-8} y={y(v)+4} textAnchor="end">{Number(v.toPrecision(3))}</text>}
      </g>)}
      <text x={left-8} y={zero+4} textAnchor="end">0</text>
      <path d={`M${left} ${zero}H${right}`} stroke="#c6c5ba" strokeDasharray="3 4"/>
      <path d={`M${left} ${y(aim)}Q${width*.46} ${y(aim)-.8} ${right} ${y(aim)}`} stroke="#ffce37" strokeWidth="5" fill="none" strokeLinecap="round"/>
      <path d={`M${left} ${top-6}Q${left-.85} ${bottom*.5} ${left} ${axis+2}M${left-2} ${axis}Q${width*.56} ${axis+.95} ${right+2} ${axis}`}
        stroke="#20211d" strokeWidth="2" strokeLinecap="round" fill="none"/>
      {months.map(({i,name},j)=><text key={i} x={x(i)} y={axis+33} textAnchor={j===0 && months[1]?.i===1?'end':'middle'}>{name}</text>)}
      <text x={(left+right)/2} y={axis+57} textAnchor="middle" className="pr-axis-name">Calendar date</text>
      {correctTrend()}
      {trace('correctRate','#195d49')}{trace('errorRate','#aa402f')}
      {columns.map((col,i)=>{
        // Draw the independent reference last. Its centre stays on the line.
        const others=col.points.filter(p=>!p.dailyProbe)
        return [...others,...col.points.filter(p=>p.dailyProbe)].map((p,j)=>{
          const retry=!p.dailyProbe
          const offset=retry && col.points.length>1 ?
            (j%2===0?1:-1)*Math.min(step*.34,6+Math.floor(j/2)*3) : 0
          const cx=x(i)+offset
          const green=!p.independent?'#868780':retry?'#85bb9b':'#195d49'
          const red=!p.independent?'#868780':retry?'#db9282':'#aa402f'
          return <g key={p.id}>
            {p.mastery && <circle cx={cx} cy={y(p.correctRate)} r="7" fill="none" stroke="#d09b00" strokeWidth="2.5"/>}
            {selected===p && col.points.length>1 && <circle cx={cx} cy={y(p.correctRate)} r="5" fill="none" stroke="#242521" strokeWidth="1"/>}
            {(!retry || selected===p) && <path d={'M'+(cx-4)+' '+y(p.recordFloor)+'h8'} stroke="#767870" strokeWidth="1.5"/>}
            <circle cx={cx} cy={y(p.correctRate)} r={retry ? '3.4':'4'} fill={green} stroke="#fcfbf7" strokeWidth="1"/>
            <path transform={'translate('+cx+' '+y(p.errorRate)+')'} d="M-3 -3L3 3M3 -3L-3 3" stroke={red} strokeWidth={retry?1.6:2.25} strokeLinecap="round"/>
          </g>
        })
      })}
    </svg>
  </div>
}
