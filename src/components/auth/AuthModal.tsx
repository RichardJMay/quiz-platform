'use client'

import { betaMode, inviteLabel } from '../../lib/beta'
import { AccountDialog } from './AccountDialog'
import s from './waitlist.module.css'
import Waitlist from './Waitlist'
import { useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'

type AuthMode = 'login' | 'register' | 'reset'

interface AuthModalProps {
  isOpen: boolean
  onClose: () => void
  mode: AuthMode
  onSwitchMode: (mode: AuthMode) => void
}

export default function AuthModal({ isOpen, onClose, mode, onSwitchMode }: AuthModalProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [adultConfirmed, setAdultConfirmed] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [showLoginSuggestion, setShowLoginSuggestion] = useState(false)

  const { signIn, signUp, resetPassword } = useAuth()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setMessage('')
    setShowLoginSuggestion(false)

    try {
      if (mode === 'login') {
        const { error } = await signIn(email, password)
        if (error) {
          setError(error.message)
        } else {
          setMessage('You’re logged in.')
          setTimeout(() => {
            onClose()
            resetForm()
          }, 1000)
        }
      } else if (mode === 'register') {
        if (!adultConfirmed) {
          setError('You must be 18 or over to create an account')
          return
        }
        
        const { error } = await signUp(email, password, fullName.trim())
        if (error) {
          setError(error.message)
        } else {
          setMessage('Registration submitted! Please check your email for confirmation.')
          setShowLoginSuggestion(true)
          // Don't auto-close, let user choose their next action
        }
      } else if (mode === 'reset') {
        const { error } = await resetPassword(email)
        if (error) {
          setError(error.message)
        } else {
          setMessage('Password reset email sent! Check your inbox.')
          setTimeout(() => {
            onSwitchMode('login')
            resetForm()
          }, 3000)
        }
      }
    } catch (err) {
      setError('An unexpected error occurred')
    } finally {
      setLoading(false)
    }
  }

  const resetForm = () => {
    setEmail('')
    setPassword('')
    setFullName('')
    setAdultConfirmed(false)
    setError('')
    setMessage('')
    setShowLoginSuggestion(false)
  }

  const handleClose = () => {
    resetForm()
    onClose()
  }

  const handleTryLogin = () => {
    setShowLoginSuggestion(false)
    onSwitchMode('login')
    // Keep email but clear other fields
    setPassword('')
    setFullName('')
    setError('')
    setMessage('')
  }

  if (!isOpen) return null
  if (betaMode && mode === 'register') {
    return <Waitlist onClose={handleClose} onLogin={() => { resetForm(); onSwitchMode('login') }}/>
  }

  const action = mode === 'login' ? 'Log in' : mode === 'register' ? 'Create account' : 'Send reset email'
  const switchTo = (next: AuthMode) => {
    resetForm()
    if (next !== 'register') setEmail(email)
    onSwitchMode(next)
  }

  return (
    <AccountDialog heading="auth-title" onClose={handleClose}>
      <h2 id="auth-title">{mode === 'login' ? 'Welcome back.' : mode === 'register' ? 'Create an account' : 'Reset your password'}</h2>
      {mode === 'reset' && <p>Enter your account email and we’ll send you a link to reset your password.</p>}
      <form onSubmit={handleSubmit} className={s.account}>
        {mode === 'register' && (
          <div>
            <label className={s.label} htmlFor="fullName">Name (optional)</label>
            <input className={s.email} id="fullName" type="text" autoComplete="name"
              value={fullName} onChange={e => setFullName(e.target.value)} />
          </div>
        )}
        <div>
          <label className={s.label} htmlFor="email">Email address</label>
          <input className={s.email} id="email" type="email" name="email" required
            autoComplete="username" placeholder="you@example.com"
            value={email} onChange={e => setEmail(e.target.value)} />
        </div>
        {mode !== 'reset' && (
          <div>
            <label className={s.label} htmlFor="password">Password</label>
            <input className={s.email} id="password" type="password" name="password" required minLength={6}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password} onChange={e => setPassword(e.target.value)} />
            {mode === 'login' && <button type="button" disabled={loading} className={s.recover}
              onClick={() => switchTo('reset')}>Forgot your password?</button>}
          </div>
        )}
        {mode === 'register' && (
          <div>
            <label className={s.check}>
              <input type="checkbox" checked={adultConfirmed} onChange={e => setAdultConfirmed(e.target.checked)} required />
              <span>I confirm I am at least 18 years old.</span>
            </label>
            <small>By creating an account, you agree to the <a href="/terms" target="_blank" rel="noopener noreferrer">Terms of Use</a>. Read the <a href="/privacy" target="_blank" rel="noopener noreferrer">Privacy Notice</a> to see how your data is used.</small>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        {message && <div role="status">{message}</div>}
        {message && showLoginSuggestion && (
          <div>
            <p>No email yet? You might already have an account with this address.</p>
            <button type="button" className={s.join} onClick={handleTryLogin}>Try logging in</button>
            <button type="button" className={s.login} onClick={() => setShowLoginSuggestion(false)}>I’ll wait for the email</button>
          </div>
        )}
        <button type="submit" className={s.join} disabled={loading}>{loading ? 'Please wait…' : action + ' →'}</button>
      </form>
      {mode === 'login' ? (
        <button type="button" className={s.login} disabled={loading} onClick={() => switchTo('register')}>
          {betaMode ? <>Need access? <b>{inviteLabel}</b></> : <>New here? <b>Sign up</b></>}
        </button>
      ) : !showLoginSuggestion && (
        <button type="button" className={s.login} disabled={loading} onClick={() => switchTo('login')}>
          {mode === 'register' ? 'Already have an account? ' : 'Back to '}<b>Log in</b>
        </button>
      )}
    </AccountDialog>
  )
}
