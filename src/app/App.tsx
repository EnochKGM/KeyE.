import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import AuthScreen, { PasswordRecovery } from '../features/auth/AuthScreen'
import LibraryApp from '../features/library/LibraryApp'
import { supabase, supabaseConfigError } from '../lib/supabase'

type Theme = 'dark' | 'light'

function savedTheme(): Theme {
  try {
    return window.localStorage.getItem('keye-theme') === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

export default function App() {
  const [theme, setTheme] = useState<Theme>(savedTheme)
  const [session, setSession] = useState<Session | null>(null)
  const [authLoading, setAuthLoading] = useState(Boolean(supabase))
  const [authError, setAuthError] = useState('')
  const [recoveryMode, setRecoveryMode] = useState(false)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try { window.localStorage.setItem('keye-theme', theme) } catch { /* Theme persistence is optional. */ }
  }, [theme])

  useEffect(() => {
    if (!supabase) return
    let active = true
    let authEventObserved = false
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      authEventObserved = true
      setSession(nextSession)
      if (event === 'PASSWORD_RECOVERY') setRecoveryMode(true)
      if (event === 'SIGNED_OUT') setRecoveryMode(false)
      setAuthLoading(false)
    })
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (!authEventObserved) {
        setSession(data.session)
        if (error) setAuthError('We could not restore your session. Sign in again to continue.')
        const locationParams = [window.location.search, window.location.hash.replace(/^#/, '?')]
        if (data.session && locationParams.some((value) => new URLSearchParams(value).get('type') === 'recovery')) setRecoveryMode(true)
      }
      setAuthLoading(false)
    }).catch(() => {
      if (!active) return
      if (!authEventObserved) {
        setSession(null)
        setAuthError('We could not restore your session. Sign in again to continue.')
      }
      setAuthLoading(false)
    })
    return () => { active = false; subscription.unsubscribe() }
  }, [])

  async function signOut() {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) setAuthError('Sign out could not be completed. Please try again.')
  }

  if (supabaseConfigError || !supabase) return <main className="config-screen"><div className="config-card"><a className="wordmark" href="/">KeyE<span>.</span></a><span className="eyebrow">LOCAL SETUP</span><h1>Connect your library.</h1><p>{supabaseConfigError}</p><p className="config-instructions">Copy <code>.env.example</code> to <code>.env.local</code>, add your Supabase project URL and publishable/anon key, then restart the development server.</p><p className="security-note">Use only a publishable/anon key in this browser app. Never add a service-role or secret key to a <code>VITE_</code> variable.</p></div></main>

  if (authLoading) return <main className="loading-page"><span className="wordmark">KeyE<span>.</span></span><div className="loading-state"><span className="spinner" />Restoring your library session…</div></main>
  if (recoveryMode && session) return <div className="app-root" data-theme={theme}><PasswordRecovery client={supabase} onDone={() => setRecoveryMode(false)} /></div>
  if (!session) return <div className="app-root" data-theme={theme}><AuthScreen client={supabase} />{authError && <div className="global-feedback" role="status">{authError}</div>}</div>

  return <div className="app-root" data-theme={theme}>
    <LibraryApp client={supabase} user={session.user} theme={theme} onThemeChange={setTheme} onSignOut={() => void signOut()} onPasswordRecovery={() => setRecoveryMode(true)} />
    {authError && <div className="global-feedback" role="alert">{authError}<button type="button" onClick={() => setAuthError('')}>Dismiss</button></div>}
  </div>
}
