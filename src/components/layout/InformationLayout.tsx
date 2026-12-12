import type { ReactNode } from 'react'
import Link from 'next/link'
import Footer from './Footer'
import styles from './InformationLayout.module.css'

export default function InformationLayout({ active, children }: { active: 'journey' | 'science'; children: ReactNode }) {
  return <div className="bl-page">
    <header className="bl-header"><div className="bl-container bl-header-inner">
      <Link className="bl-wordmark" href="/" aria-label="BehaviorLingo home">
        <span className="bl-wordmark-mark" aria-hidden="true">BL</span><span>behavior<span>lingo</span></span>
      </Link>
      <nav className={`bl-header-actions ${styles.headerNav}`} aria-label="Main navigation">
        <Link className="bl-button bl-button-quiet" href="/">Home</Link>
        <Link className="bl-button bl-button-quiet" href="/how-it-works" aria-current={active === 'journey' ? 'page' : undefined}>How it works</Link>
        <Link className="bl-button bl-button-quiet" href="/science" aria-current={active === 'science' ? 'page' : undefined}>The Science</Link>
      </nav>
    </div></header>
    <main className={styles.main}>{children}</main>
    <Footer />
  </div>
}
