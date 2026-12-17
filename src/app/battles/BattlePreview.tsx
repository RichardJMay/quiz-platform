'use client'

import {useState} from 'react'
import Image from 'next/image'
import ProductInvite from '@/components/ProductInvite'
import {rivals,upcoming} from './roster'
import s from './page.module.css'

const topics=[
  {id:-1,name:'Motivating Operations',area:'Concepts and principles',team:rivals.map(r=>r.name)},
  ...upcoming
]

export default function BattlePreview(){
  const [pick,select]=useState({topic:-1,level:0})
  return <section aria-label="Battle previews">
    <p className={s.catalogueNote}><strong>Currently in beta testing</strong> · Choose an opponent to preview a matchup. Topics are opening in stages.</p>
    {topics.map(topic=>{
      const active=pick.topic===topic.id
      const name=topic.team[pick.level]
      return <section key={topic.id} className={s.previewTopic} aria-label={topic.name}>
        <div>
          <span className={s.kicker}>{topic.area}</span>
          <h2>{topic.name}</h2>
        </div>
        <div className={s.lineup} role="group" aria-label={'Choose an opponent for '+topic.name}>
          {topic.team.map((person,i)=>
            <button key={i} type="button" aria-pressed={active && i===pick.level}
              onClick={()=>select({topic:topic.id,level:i})}>
              <span className={s.bars} aria-hidden="true">{rivals.map((r,j)=><i key={r.name} data-on={j<=i}/>)}</span>
              <Image unoptimized alt="" width={160} height={160}
                src={topic.id===-1 ? '/bl-battles/'+person+'-neutral.svg' : '/bl-battles/team-'+topic.id+'.svg'}
                style={{objectFit:'cover',objectPosition:(i*100/3)+'% center',height:'auto',aspectRatio:'1'}}/>
              <strong>{person}</strong><small>Level {i+1}</small>
            </button>)}
        </div>
        {active && <div className={s.challenge}>
          <div aria-live="polite">
            <b>Level {pick.level+1} · {name}</b>
            <p>{topic.id===-1 ? rivals[pick.level].focus : topic.name+' · Topic preview'}</p>
          </div>
          <ProductInvite className={s.action}/>
        </div>}
      </section>
    })}
  </section>
}
