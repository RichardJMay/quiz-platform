import Link from 'next/link'
import Footer from './Footer'
import type { ReactNode } from 'react'
import { Outfit } from 'next/font/google'
import s from './GuideLayout.module.css'

const outfit = Outfit({subsets:['latin']})
export default function GuideLayout({active,children}:{active:string;children:ReactNode}) {
  return <div className={outfit.className+' '+s.paper}>
    <header className={s.header}>
      <Link href="/" className={s.logo} aria-label="BehaviorLingo home">behavior<svg viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" d="M36 0H64V36H100V64H64V100H36V64H0V36H36Z"/></svg>lingo</Link>
      <Link href="/">← Home</Link>
    </header>
    <main className={s.main}>{children}</main>
    <Footer active={active}/>
  </div>
}
