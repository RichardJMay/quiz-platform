import type { ReactNode } from 'react'
import GuideLayout from './GuideLayout'
import s from './GuideLayout.module.css'

export default function LegalLayout({ title, active, children }: {
  title:string; active:'/privacy'|'/terms'; children:ReactNode
}) {
  return <GuideLayout active={active}>
    <article className={s.legal}>
      <header>
        <p className={s.label}>{active==='/privacy'?'Your data':'Using the site'}</p>
        <h1>{title}</h1>
        {active==='/terms'
          ? <time dateTime="2026-12-17">Updated 17 December 2026</time>
          : <time dateTime="2026-12-12">Updated 12 December 2026</time>}
      </header>
      <div className={s.copy}>{children}</div>
    </article>
  </GuideLayout>
}
