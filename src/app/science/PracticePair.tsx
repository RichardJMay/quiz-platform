import type { ReactNode } from 'react'
import s from './page.module.css'

export function focusStep(heading:HTMLHeadingElement|null){
  if(!heading)return
  requestAnimationFrame(()=>{
    if(!heading.isConnected)return
    heading.focus({preventScroll:true})
    const pair=heading.closest<HTMLElement>('.'+s.spread)
    const start=pair || heading
    if(start && start.getBoundingClientRect().top<0)start.scrollIntoView({block:'start'})
  })
}

export default function PracticePair({principles,current,story,children}:{
  principles:string[][]; current:string; story:string; children:ReactNode
}){
  const index=principles.findIndex(row=>row[0]===current)
  const [,title,method,copy]=principles[index]
  return <div className={s.spread}>
    <div className={s.sample}>
      <div className={s.pairLabel}>Try it yourself <span className={s.badge}>Principle {index+1}</span></div>
      {children}
    </div>
    <div className={s.explain}>
      <section className={s.live} id={current} aria-live="polite" aria-atomic="true">
        <div className={s.pairLabel}>Why it works <span className={s.badge}>Principle {index+1}</span></div>
        <h2>{title}</h2>
        <p>{story || copy}</p>
        <strong>{method}</strong>
      </section>
      <div className={s.more}>
        <h3>All principles</h3>
        {principles.map(([id,name,term,description],i)=>
          <details key={id} id={i===index?undefined:id} aria-current={i===index?'step':undefined}>
            <summary><span className={s.number} aria-hidden="true">{i+1}</span>{name}</summary>
            <p>{description}</p><strong>{term}</strong>
          </details>)}
      </div>
    </div>
  </div>
}
