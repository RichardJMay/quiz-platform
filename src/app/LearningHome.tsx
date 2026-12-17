'use client'

import { useEffect, useState, useRef, type CSSProperties } from 'react'
import Footer from '@/components/layout/Footer'
import SocialIcons from '@/components/SocialIcons'
import { supabase, supabasePublic } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import AuthModal from '@/components/auth/AuthModal'
import { useAuth } from '../contexts/AuthContext'
import {FluencyGate} from '../components/FluencyAccess'
import {useProductAccess} from '../components/useProductAccess'
import FluencyLibrary from './FluencyLibrary'

import Image from 'next/image'
import { Outfit } from 'next/font/google'
import './home-v2.css'
import { ArrowRight } from 'lucide-react'

const outfit = Outfit({ subsets: ['latin'], variable: '--outfit' })
const choices = [
  ['Fluency', 'Evidence-based instruction and skills tracking to build exam-ready fluency across key terms', 'Explore fluency', 'record'],
  ['Battles', 'Choose an opponent and race the clock in ten-question challenge battles', 'Explore matchups', 'keys'],
  ['Bitesize modules', 'Free interactive programmed instruction with guided examples, practice questions and mini-games', 'Browse modules', 'reader'],
] as const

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

interface ContinueQuiz {
  owner: string
  id: string
  title: string
  context?: boolean
}

export default function LearningHome({ areaId, children, battles=false }: { battles?:boolean; areaId?: string; children?: React.ReactNode }) {
  const section = Boolean(children)
  const dialog = useRef<HTMLDialogElement>(null)
  const [areas, setAreas] = useState(false)

  function openAccount() {
    dialog.current?.showModal()
  }
  useEffect(() => {
    if (section) return
    function sync() {
      setAreas(['#modules', '#fluency'].includes(window.location.hash))
      window.scrollTo(0, 0)
    }
    sync()
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [section])
  function explore(index:number) {
    if (index === 0) {
      if (areaId || section) router.push('/#modules')
      else window.location.hash = 'modules'
    }
    else if (index === 1 && !battles) router.push('/battles')
    else if (index === 2 && (!section || battles || window.location.pathname !== '/bitesize')) router.push('/bitesize')
    else window.scrollTo(0, 0)
  }
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'reset'>('login')
  const [continueQuiz, setContinueQuiz] = useState<ContinueQuiz | null>(null)
  const [continueLoading, setContinueLoading] = useState(false)
  const router = useRouter()
  const { user, signOut, loading: authLoading } = useAuth()
  const access = useProductAccess(!section && Boolean(areaId || areas))
  const member = access.status === 'member'



  useEffect(() => {
    let cancelled = false
    setContinueQuiz(null)

    if (!member || !user || (!areaId && !areas)) {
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
          setContinueQuiz({ owner: user.id, id: recent.quizId, title: banked.get(recent.quizId)!, context: recent.context })
        }
      } catch (error) {
        console.error('Could not load recent practice:', error)
      } finally {
        if (!cancelled) setContinueLoading(false)
      }
    }

    void loadContinueQuiz()
    return () => { cancelled = true }
  }, [user?.id, areaId, areas, member])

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
            <a href={areaId || section ? "/" : "#top"} className="home" aria-label="BehaviorLingo home">
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 0h6v7h7v6h-7v7H7v-7H0V7h7z" fill="currentColor"/></svg>
            </a>
            {['Fluency','Battles','Bitesize'].map((label,index) =>
              <button key={label} aria-current={(index === 0 && (areas || areaId)) || (section && index === (battles ? 1 : 2)) ? 'page' : undefined} onClick={() => explore(index)}>{label}</button>)}
          </nav>
          <button className="login" disabled={authLoading} onClick={() => user ? openAccount() : handleAuthModalOpen('login')}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="7.5" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2"/></svg>
            {authLoading ? '…' : user ? 'Account' : 'Log in'}
          </button>
        </header>
        {children ?? (areaId || areas ? <FluencyGate access={access} catalogue><FluencyLibrary key={areaId || 'library'} areaId={areaId}
          userId={member ? user?.id : undefined} authLoading={authLoading}
          recent={member && continueQuiz?.owner === user?.id ? continueQuiz : null} recentLoading={member && continueLoading} /></FluencyGate> : <main>
          <div className="hero">
            <h1><AnimatedLogo /></h1>
            <p className="tag">Three ways to learn the language of behavior analysis.</p>
            <p className="training">Build your skills from your first course through to RBT®, BCaBA® and BCBA® exam preparation.</p>
          </div>
          <section className="options" aria-label="Explore BehaviorLingo">
            {choices.map(([title, copy, action, image], index) =>
              <a key={title} className="option" href={index===0?'#modules':index===1?'/battles':'/bitesize'}>
                {image==='reader' && <span aria-hidden="true" className="free-sticker">Free</span>}
                <Image className="drawing" width={720} height={480} src={`/bl-home/${image}.webp`} alt="" unoptimized />
                <span className="title">{title}</span>
                <span className="copy">{copy}</span>
                <span className="open">{action}<ArrowRight aria-hidden="true" strokeWidth={1.7}/></span>
              </a>)}
          </section>
          <SocialIcons home/>
        </main>)}
        <Footer homeAnchor={!areaId && !section} />
        <dialog ref={dialog} aria-labelledby="panel-title" data-view="account"
          onClick={event => {
            const d = event.currentTarget
            const box = d.getBoundingClientRect()
            if (event.target === d && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)) d.close()
          }}>
          <button className="cross" aria-label="Close" onClick={() => dialog.current?.close()}>×</button>
            <h2 id="panel-title">Your account</h2>
            <p className="account-name">{user?.user_metadata?.full_name || user?.email}</p>
            <button className="launch" onClick={() => { dialog.current?.close(); void handleSignOut() }}>Sign out</button>
        </dialog>
      </div>
    </div>
    <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} mode={authMode} onSwitchMode={setAuthMode} />
  </>
}
