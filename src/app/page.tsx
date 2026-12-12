'use client'

import { useEffect, useState, useRef, type CSSProperties } from 'react'
import Link from 'next/link'
import { supabase, supabasePublic } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import AuthModal from '@/components/auth/AuthModal'
import { useAuth } from '../contexts/AuthContext'
import { ArrowRight } from 'lucide-react'

import Image from 'next/image'
import { Outfit } from 'next/font/google'
import './home-v2.css'

const outfit = Outfit({ subsets: ['latin'], variable: '--outfit' })
const choices = [
  ['Fluency sprints', 'Practise key terms and track your speed and accuracy over time.', 'Explore fluency', 'record'],
  ['Battles', 'Meet the opponents for each topic and see which packs you find trickiest.', 'Explore matchups', 'keys'],
  ['Bitesize modules', 'Work through tricky concepts with examples, practice and a battle.', 'Browse modules', 'reader'],
] as const
type Panel = 'account' | 'why' | 'battles' | 'bitesize'

function Wordmark() {
  return <span className="wordmark" role="img" aria-label="BehaviorLingo">behavior<svg viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" d="M36 0H64V36H100V64H64V100H36V64H0V36H36Z"/></svg>lingo</span>
}

function AnimatedLogo() {
  const [motion, setMotion] = useState<{order:number[], angles:number[], replay:number} | null>(null)
  function shuffle() {
    const order = Array.from({length:13}, (_, i) => i)
    for (let k = order.length - 1; k > 0; k--) {
      const j = Math.floor(Math.random() * (k + 1))
      ;[order[k], order[j]] = [order[j], order[k]]
    }
    const angles = order.map(() => Math.random() * 16 - 8)
    setMotion(previous => ({order, angles, replay:(previous?.replay ?? 0)+1}))
  }
  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    shuffle()
  }, [])
  return <button className="mark" data-ready={Boolean(motion)} aria-label="BehaviorLingo · Replay animation" onClick={shuffle}
    style={{'--pd':'1235ms'} as CSSProperties}>
    {Array.from('behavior+lingo').map((letter, i) => {
      const j = i > 8 ? i - 1 : i
      const key = (motion?.replay ?? 0) + '-' + i
      if (letter === '+') return <span key={key} className="plus" aria-hidden="true"><svg viewBox="0 0 1 1"><path d="M.36 0H.64V.36H1V.64H.64V1H.36V.64H0V.36H.36Z" fill="currentColor"/><defs><clipPath id="pc"><path d="M.36 0H.64V.36H1V.64H.64V1H.36V.64H0V.36H.36Z"/></clipPath></defs><g clipPath="url(#pc)"><polygon className="sweep" points=".12,-.1 .33,-.1 .19,1.1 -.02,1.1" fill="#fff" opacity=".9"/></g></svg><span className="spark"><svg viewBox="-10 -10 20 20"><path d="M0-10C1 -2 2-1 10 0 2 1 1 2 0 10-1 2-2 1-10 0-2-1-1-2 0-10Z" fill="#ffd23f" stroke="#e0a800" strokeWidth=".6"/></svg></span><span className="spark s2"><svg viewBox="-10 -10 20 20"><path d="M0-10C1 -2 2-1 10 0 2 1 1 2 0 10-1 2-2 1-10 0-2-1-1-2 0-10Z" fill="#ffd23f" stroke="#e0a800" strokeWidth=".6"/></svg></span></span>
      return <span key={key} className="ch" aria-hidden="true"
        style={{'--i':motion?.order[j] ?? j, '--r':(motion?.angles[j] ?? 0)+'deg'} as CSSProperties}>{letter}</span>
    })}
  </button>
}

interface Category {
  id: string
  name: string
  description: string
  icon_name: string
  color_class: string
  quizzes: { count: number }[]
}

interface ContinueQuiz {
  id: string
  title: string
  context?: boolean
}

export default function LandingPage() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [panel, setPanel] = useState<Panel>('why')
  const [areas, setAreas] = useState(false)
  const [failed, setFailed] = useState(false)
  function openPanel(next: Panel) {
    setPanel(next)
    dialog.current?.showModal()
  }
  useEffect(() => {
    function sync() {
      setAreas(['#modules', '#fluency'].includes(window.location.hash))
      window.scrollTo(0, 0)
    }
    sync()
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])
  function explore(index:number) {
    if (index === 0) window.location.hash = 'modules'
    else openPanel(index === 1 ? 'battles' : 'bitesize')
  }
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'reset'>('login')
  const [continueQuiz, setContinueQuiz] = useState<ContinueQuiz | null>(null)
  const [continueLoading, setContinueLoading] = useState(false)
  const router = useRouter()
  const { user, signOut, loading: authLoading } = useAuth()

  useEffect(() => {
    void loadCategories()
  }, [])

  useEffect(() => {
    let cancelled = false
    setContinueQuiz(null)

    if (!user) {
      setContinueLoading(false)
      return
    }

    setContinueLoading(true)
    const loadContinueQuiz = async () => {
      try {
        const [attemptResult, sessionResult, trialResult, contextResult] = await Promise.all([
          supabase.from('quiz_attempts').select('quiz_id, completed_at')
            .eq('user_id', user.id).order('completed_at', { ascending: false }).limit(10),
          supabase.from('adaptive_sessions').select('id, quiz_id, started_at, completed_at')
            .eq('user_id', user.id).order('started_at', { ascending: false }).limit(10),
          supabase.from('adaptive_trials').select('session_id, answered_at')
            .eq('user_id', user.id).order('answered_at', { ascending: false }).limit(10),
          supabase.from('context_practice_attempts').select('quiz_id, completed_at')
            .eq('user_id', user.id).order('completed_at', { ascending: false }).limit(10),
        ])
        const { data: attempts, error: attemptsError } = attemptResult
        const { data: sessions, error: sessionsError } = sessionResult
        const { data: trials, error: trialsError } = trialResult
        if (attemptsError) throw attemptsError
        if (sessionsError) throw sessionsError
        if (trialsError) throw trialsError
        if (contextResult.error) throw contextResult.error
        const latestAnswer = new Map<string, string>()
        for (const trial of trials || []) {
          if (!latestAnswer.has(trial.session_id)) latestAnswer.set(trial.session_id, trial.answered_at)
        }
        const candidates = [
          ...(attempts || []).map(row => ({ quizId: row.quiz_id, at: row.completed_at || '', context: false })),
          ...(contextResult.data || []).map(row => ({ quizId: row.quiz_id, at: row.completed_at || '', context: true })),
          ...(sessions || []).map(row => ({ quizId: row.quiz_id, context: false,
            at: [row.started_at, row.completed_at, latestAnswer.get(row.id)]
              .filter((value): value is string => Boolean(value)).sort().at(-1)! })),
        ].filter(row => row.at).sort((a, b) => b.at.localeCompare(a.at))
        if (!candidates.length) return

        const { data: available, error: quizzesError } = await supabasePublic
          .from('quizzes')
          .select('id, title, quiz_mode')
          .in('id', [...new Set(candidates.map(candidate => candidate.quizId))])
          .eq('is_listed', true)

        if (quizzesError) throw quizzesError
        const banked = new Map((available ?? [])
          .filter(quiz => quiz.quiz_mode === 'banked')
          .map(quiz => [quiz.id, quiz.title]))
        const recent = candidates.find(candidate => banked.has(candidate.quizId))
        if (!cancelled && recent) {
          setContinueQuiz({ id: recent.quizId, title: banked.get(recent.quizId)!, context: recent.context })
        }
      } catch (error) {
        console.error('Could not load recent practice:', error)
      } finally {
        if (!cancelled) setContinueLoading(false)
      }
    }

    void loadContinueQuiz()
    return () => { cancelled = true }
  }, [user?.id])

  const loadCategories = async () => {
    setLoading(true)
    setFailed(false)
    const ac = new AbortController()
    const timeout = setTimeout(() => ac.abort('timeout'), 8000)

    try {
      const { data, error } = await supabasePublic
        .from('quiz_categories')
        .select(`
          *,
          quizzes(count)
        `)
        .eq('is_active', true)
        .eq('quizzes.is_listed', true)
        .order('display_order')
        .abortSignal(ac.signal)

      if (error) throw error
      setCategories(data ?? [])
    } catch (error) {
      setFailed(true)
      setCategories([])
      console.error('Categories fetch failed:', error)
    } finally {
      clearTimeout(timeout)
      setLoading(false)
    }
  }

  const handleCategoryClick = (categoryId: string, categoryName: string) => {
    router.push(`/category?id=${categoryId}&name=${encodeURIComponent(categoryName)}`)
  }

  const handleAuthModalOpen = (mode: 'login' | 'register' | 'reset') => {
    setAuthMode(mode)
    setAuthModalOpen(true)
  }

  const handleSignOut = async () => {
    try {
      const { error } = await signOut()
      if (error) throw error
      router.replace('/')
    } catch (error) {
      console.error('Sign out error:', error)
    }
  }


  return <>
    <div id="top" className={`bl-v2 ${outfit.variable}`}>
      <div className="wrap">
        <header>
          <nav aria-label="Learning areas">
            <a href="#top" className="home" aria-label="BehaviorLingo home">
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 0h6v7h7v6h-7v7H7v-7H0V7h7z" fill="currentColor"/></svg>
            </a>
            {['Fluency','Battles','Bitesize'].map((label,index) =>
              <button key={label} onClick={() => explore(index)}>{label}</button>)}
          </nav>
          <button className="login" disabled={authLoading} onClick={() => user ? openPanel('account') : handleAuthModalOpen('login')}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="7.5" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2"/></svg>
            {authLoading ? '…' : user ? 'Account' : 'Log in'}
          </button>
        </header>
        {areas ? <main className="areas" id="modules">
          <a className="back" href="#top">← Home</a>
          <h1>Choose a fluency area</h1>
          {user && continueQuiz ? <button className="resume"
            onClick={() => router.push(`/quiz?id=${encodeURIComponent(continueQuiz.id)}${continueQuiz.context ? '&stage=context' : ''}`)}>
            Continue practice · {continueQuiz.title} →</button> :
            continueLoading && <p role="status">Finding your recent practice…</p>}
          {!authLoading && !user && <p><button onClick={() => handleAuthModalOpen('register')}><u>Create an account</u></button> to save your progress.</p>}
          {loading ? <p role="status">Loading areas…</p> : failed ?
            <p role="alert">Couldn’t load practice areas. <button onClick={() => void loadCategories()}><u>Try again</u></button></p> :
            !categories.length ? <p>No practice areas are available yet.</p> :
            categories.map(category => {
              const count = category.quizzes?.[0]?.count ?? 0
              return <button className="secondary" key={category.id} onClick={() => handleCategoryClick(category.id,category.name)}>
                {category.name}<small>{count} {count === 1 ? 'pack' : 'packs'}</small><ArrowRight aria-hidden="true"/>
              </button>
            })}
        </main> : <main>
          <div className="hero">
            <h1><AnimatedLogo /></h1>
            <p className="tag">Three ways to learn the language of behavior analysis.</p>
          </div>
          <section className="options" aria-label="Explore BehaviorLingo">
            {choices.map(([title, copy, action, image], index) =>
              <button key={title} className="option" onClick={() => explore(index)}>
                <Image className="drawing" width={720} height={480} src={`/bl-home/${image}.webp`} alt="" unoptimized />
                <span className="title">{title}</span>
                <span className="copy">{copy}</span>
                <span className="open">{action}<ArrowRight aria-hidden="true" strokeWidth={1.7}/></span>
              </button>)}
          </section>
        </main>}
        <footer>
          <span>© 2026 <Wordmark /></span>
          <div className="legal">
            <Link href="/how-it-works">How it works</Link><Link href="/science">The science</Link>
            <Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link>
          </div>
          <button onClick={() => openPanel('why')} aria-haspopup="dialog"><span>Why <Wordmark />?</span><span className="arrow" aria-hidden="true">↗</span></button>
        </footer>
        <dialog ref={dialog} aria-labelledby="panel-title" data-view={panel === 'why' ? '4' : panel}
          onClick={event => {
            const d = event.currentTarget
            const box = d.getBoundingClientRect()
            if (event.target === d && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)) d.close()
          }}>
          <button className="cross" aria-label="Close" onClick={() => dialog.current?.close()}>×</button>
          {panel === 'account' && <>
            <h2 id="panel-title">Your account</h2>
            <p className="account-name">{user?.user_metadata?.full_name || user?.email}</p>
            <Link href="/progress" className="secondary">My progress <ArrowRight/></Link>
            <button className="launch" onClick={() => { dialog.current?.close(); void handleSignOut() }}>Sign out</button>
          </>}
          {panel === 'why' && <div className="story">
            <h2 id="panel-title">Why <Wordmark />?</h2>
            <div className="byline"><span className="initials" aria-hidden="true">RM</span><div><b>Dr Richard May</b> <small>PhD, BCBA-D</small><a href="https://pure.southwales.ac.uk/en/persons/richard-may/" target="_blank" rel="noopener">Associate Professor, University of South Wales ↗</a></div></div>
            <p>Profile coming soon.</p>
            <p className="series"><strong>The science behind <Wordmark /></strong>Blog series in development.</p>
            <Link href="/science" className="secondary">How the practice works <ArrowRight/></Link>
          </div>}
          {panel === 'battles' && <>
            <h2 id="panel-title">Battles</h2>
            <p>Preview the opponents for each topic. The preview uses sample progress and runs separately from your account.</p>
            <a className="launch" href="https://behaviorlingo-fluency-preview-rm.tangyarena128.chatgpt.site/#battles" target="_blank" rel="noopener noreferrer">Preview matchups ↗</a>
          </>}
          {panel === 'bitesize' && <>
            <h2 id="panel-title">Bitesize modules</h2>
            <p>These three previews open separately. Your progress here won’t change.</p>
            <a className="secondary" href="https://claude.ai/artifact/6YiHyLiXG54s3J3JBL9fdZ" target="_blank" rel="noopener noreferrer">Motivating Operations  ↗</a>
            <a className="secondary" href="https://behaviorlingo-stimulus-control-rm.tangyarena128.chatgpt.site" target="_blank" rel="noopener noreferrer">Stimulus Control  ↗</a>
            <a className="secondary" href="https://behaviorlingo-schedules-rm.tangyarena128.chatgpt.site" target="_blank" rel="noopener noreferrer">Schedules of Reinforcement  ↗</a>
          </>}
        </dialog>
      </div>
    </div>
    <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} mode={authMode} onSwitchMode={setAuthMode} />
  </>
}
