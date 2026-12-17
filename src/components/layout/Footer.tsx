import Link from 'next/link'
import { Outfit } from 'next/font/google'
import s from './Footer.module.css'

const outfit = Outfit({subsets:['latin']})
const links = [
  ['/how-it-works','How it works'],
  ['/science','The science'],
  ['/privacy','Privacy'],
  ['/terms','Terms'],
] as const

function Wordmark() {
  return <span className={s.wordmark} role="img" aria-label="BehaviorLingo">behavior<svg viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" d="M36 0H64V36H100V64H64V100H36V64H0V36H36Z"/></svg>lingo</span>
}

function Arrow() {
  return <svg className={s.arrow} viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M3 13 13 3M4 3h9v9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
}

export default function Footer({active, homeAnchor=false}:{active?:string;homeAnchor?:boolean}) {
  const brand = <><span>© 2026</span> <Wordmark /></>
  const items = links.map(([href,label])=>
    <Link key={href} href={href} aria-current={active===href?'page':undefined}>{label}</Link>)
  return <footer className={s.footer+' '+outfit.className}>
    {homeAnchor
      ? <a href="#top" className={s.brand} aria-label="BehaviorLingo home">{brand}</a>
      : <Link href="/" className={s.brand} aria-label="BehaviorLingo home">{brand}</Link>}
    <nav aria-label="Footer navigation">
      <div className={s.group}>{items.slice(0,2)}</div>
      <div className={s.group}>
        {items.slice(2)}
        <a href="mailto:support@behaviorlingo.com">Contact us<Arrow /></a>
      </div>
    </nav>
    <Link className={s.why} href="/why" aria-current={active==='/why'?'page':undefined}>
      <span>Why <Wordmark />?</span><Arrow />
    </Link>
    <small className={s.notice}>
  <Wordmark /> is independent and is not affiliated with, sponsored by, or endorsed by the Behavior Analyst Certification Board® (BACB®).
</small>
  </footer>
}
