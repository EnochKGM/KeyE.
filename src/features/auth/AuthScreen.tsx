import { useState, type FormEvent } from 'react'
import { ArrowUpRight, KeyRound, Music2 } from 'lucide-react'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../../lib/database.types'

type Props = { client: SupabaseClient<Database> }
type Mode = 'sign-in' | 'sign-up' | 'reset'

function authMessage(message: string) {
  const value = message.toLowerCase()
  if (value.includes('invalid login') || value.includes('invalid credentials')) return 'That email and password do not match.'
  if (value.includes('password should be at least') || value.includes('password must be')) return 'Use a password with at least eight characters.'
  if (value.includes('rate limit') || value.includes('too many requests')) return 'Too many attempts. Wait a little and try again.'
  if (value.includes('email not confirmed')) return 'Confirm your email from the message Supabase sent, then sign in.'
  return 'We could not complete that request. Check your details and try again.'
}

export function PasswordRecovery({ client, onDone }: { client: SupabaseClient<Database>; onDone: () => void }) {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const { error: updateError } = await client.auth.updateUser({ password })
      if (updateError) throw updateError
      setNotice('Your password has been updated.')
      window.setTimeout(onDone, 800)
    } catch (cause) {
      setError(authMessage(cause instanceof Error ? cause.message : ''))
    } finally {
      setBusy(false)
    }
  }

  return <main className="recovery-layout"><section className="recovery-card">
    <a className="wordmark" href="/" aria-label="KeyE home">KeyE<span>.</span></a>
    <span className="eyebrow">ACCOUNT SECURITY</span>
    <h1>Choose a new password.</h1>
    <p>Use at least eight characters. Your library stays attached to your account.</p>
    <form className="form-stack" onSubmit={submit}>
      <label className="field-label" htmlFor="new-password">New password</label>
      <input className="text-input" id="new-password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required value={password} onChange={(event) => setPassword(event.target.value)} />
      {error && <p role="alert" className="feedback error">{error}</p>}
      {notice && <p role="status" className="feedback success">{notice}</p>}
      <button type="submit" className="button primary" disabled={busy}>{busy ? 'Updating…' : 'Update password'}</button>
      <button type="button" className="text-button emphasized" onClick={onDone}>Back to library</button>
    </form>
  </section></main>
}

export default function AuthScreen({ client }: Props) {
  const [mode, setMode] = useState<Mode>('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    setBusy(true)
    try {
      if (mode === 'reset') {
        const { error: resetError } = await client.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: window.location.origin,
        })
        if (resetError) throw resetError
        setNotice('If an account uses that email, a password reset link is on its way.')
      } else if (mode === 'sign-up') {
        const { data, error: signUpError } = await client.auth.signUp({ email: email.trim(), password })
        if (signUpError) throw signUpError
        if (!data.session) {
          setNotice('Check your inbox to confirm your email, then come back to sign in.')
          setPassword('')
          setMode('sign-in')
        }
      } else {
        const { error: signInError } = await client.auth.signInWithPassword({ email: email.trim(), password })
        if (signInError) throw signInError
      }
    } catch (cause) {
      setError(authMessage(cause instanceof Error ? cause.message : ''))
    } finally {
      setBusy(false)
    }
  }

  const title = mode === 'sign-up' ? 'Make room for your music.' : mode === 'reset' ? 'A fresh start.' : 'Your songs, in good company.'
  const action = mode === 'sign-up' ? 'Create account' : mode === 'reset' ? 'Send reset link' : 'Sign in'

  return (
    <main className="auth-layout">
      <aside className="auth-aside">
        <a className="wordmark" href="/" aria-label="KeyE home">KeyE<span>.</span></a>
        <div className="auth-aside-copy">
          <span className="eyebrow">A PERSONAL KEYBOARD STYLE LIBRARY</span>
          <Music2 size={22} strokeWidth={1.5} aria-hidden="true" />
          <p>Your songs.<br />Your sound.<br /><em>Your library.</em></p>
        </div>
        <span className="auth-footnote">MADE FOR THE MUSIC BETWEEN THE NOTES.</span>
      </aside>
      <section className="auth-panel" aria-labelledby="auth-title">
        <div className="auth-form-wrap">
          <span className="eyebrow">PRIVATE BY DESIGN</span>
          <h1 id="auth-title">{title}</h1>
          <p className="auth-intro">Sign in to keep your arrangements and keyboard styles close, wherever you play.</p>

          <form className="form-stack" onSubmit={submit}>
            <label className="field-label" htmlFor="auth-email">Email address</label>
            <input id="auth-email" className="text-input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={320} />
            {mode !== 'reset' && <>
              <label className="field-label" htmlFor="auth-password">Password</label>
              <input id="auth-password" className="text-input" type="password" autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} maxLength={128} />
              <span className="field-help">At least eight characters.</span>
            </>}

            {error && <p className="feedback error" role="alert">{error}</p>}
            {notice && <p className="feedback success" role="status">{notice}</p>}

            <button className="button primary auth-submit" type="submit" disabled={busy}>
              {busy ? 'Please wait…' : action}<ArrowUpRight size={16} aria-hidden="true" />
            </button>
          </form>

          <div className="auth-links">
            {mode === 'sign-in' && <>
              <button type="button" className="text-button" onClick={() => { setMode('reset'); setError(''); setNotice('') }}>Forgot password?</button>
              <p>New here? <button type="button" className="text-button emphasized" onClick={() => { setMode('sign-up'); setError(''); setNotice('') }}>Create an account</button></p>
            </>}
            {mode !== 'sign-in' && <button type="button" className="text-button emphasized" onClick={() => { setMode('sign-in'); setError(''); setNotice('') }}><KeyRound size={14} /> Back to sign in</button>}
          </div>
        </div>
      </section>
    </main>
  )
}
