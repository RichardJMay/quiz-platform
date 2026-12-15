'use client'

import type { ReactNode } from 'react'
import { useEffect, useRef } from 'react'
import { Outfit } from 'next/font/google'
import Link from 'next/link'
import './practice-frame.css'

const outfit = Outfit({subsets:['latin']})

export function PracticeFrame({title, stage, back, children, answered, total, ready, scenario, exit = 'Pack map', busy = false}: {
  title:string; stage:'Baseline' | 'Build accuracy' | 'Choose the term' | 'Type the term' | 'Terms in context' | 'Marginal differences' | 'Fluency'; back:string; children:ReactNode
  scenario?:number; answered?:number; total?:number; ready?:string; exit?:string; busy?:boolean
}) {
  const active = answered !== undefined && total !== undefined && total > 0
  return <div className={'practice-v2 '+outfit.className}>
    <header>
      <Link className="pv-home" href={back} aria-label="Return to pack map" aria-disabled={busy}
        onClick={e => { if (busy) e.preventDefault() }}>
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
          <path d="M7 0h6v7h7v6h-7v7H7v-7H0V7h7z" fill="currentColor"/>
        </svg>
      </Link>
      <span className="pv-title">{title.replace(/^Principles:\s*/i,'').replace(/\s+(?=\d+$)/,'\u00a0')}</span>
      <Link href={back} className="pv-exit" aria-disabled={busy}
        onClick={e => { if (busy) e.preventDefault() }}>← {exit}</Link>
    </header>
    <main>
      <div className="pv-rail">
        <span className="pv-phase">{stage}</span>
        {ready && <span className="pv-ready">{ready}</span>}
        {active && <span className="pv-count">{scenario === undefined ? 'Definition '+Math.min(answered+1,total) : 'Scenario '+scenario} of {total}</span>}
      </div>
      {active && <div className="pv-track" role="progressbar" aria-label="Answers recorded"
        aria-valuemin={0} aria-valuemax={total} aria-valuenow={answered}>
        <span style={{width:100*answered/total+'%'}}/>
      </div>}
      {children}
    </main>
  </div>
}

type Feedback = { correct:boolean; correctTerm:string; explanation?:string | null }
export function Definition({text, options, selected, select, busy, feedback, example, children}: {
  text:string; options:{id:string;text:string}[]; selected:string|null; select:(id:string)=>void
  busy:boolean; feedback?:Feedback|null; example?:string|null; children?:ReactNode
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus({preventScroll:true})
    window.scrollTo(0,0)
  },[])
  return <>
    <h1 ref={heading} tabIndex={-1}>{text}</h1>
    {example && <div role="status" className="pv-example"><strong>Example in context</strong>{example}</div>}
    <div className="pv-bank" role="group" aria-label="Choose the matching term">
      {options.map(term => {
        const chosen = selected === term.id
        const result = feedback && term.text === feedback.correctTerm ? 'correct' :
          feedback && chosen && !feedback.correct ? 'incorrect' : undefined
        return <button type="button" key={term.id} aria-pressed={chosen}
          data-result={result} disabled={busy || !!feedback} onClick={() => select(term.id)}>{term.text}</button>
      })}
    </div>
    {feedback && <div className="pv-feedback" role="status" data-right={feedback.correct}>
      <span>{feedback.correct ? 'Correct' : 'Correct answer'}</span>
      <strong>{feedback.correctTerm}</strong>
      {feedback.explanation && <p>{feedback.explanation}</p>}
    </div>}
    {children}
  </>
}

export function Readiness({ready,total}: {ready:number;total:number}) {
  return <div className="pv-readiness">
    <div><span>Terms ready</span><strong>{ready} of {total}</strong></div>
    <div className="pv-track" aria-hidden="true"><span style={{width:(total ? 100*ready/total : 0)+'%'}}/></div>
    <p>A term becomes ready when you answer correctly without help in two separate completed sessions. A later error can put it back into practice.</p>
  </div>
}
