import { useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from './auth'
import { connectionRequest } from './api'
import { SessionConnection } from './SessionConnection'
import './screens.css'
import { StudyLibrary } from './StudyLibrary'

function Layout({ children, dashboard = false }: { children: ReactNode, dashboard?: boolean }) {
  return (
    <main className="study-screen">
      <div className={dashboard ? 'study-shell study-dashboard' : 'study-shell'}>
        <div className="study-brand">
          <svg viewBox="0 0 48 44" width="46" height="42" fill="none" aria-hidden="true">
            <path d="M24 3v5m-11-.8 3.2 4.1M35 7.2l-3.2 4.1" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" />
            <path d="M7 13c5.8.2 11 2.4 15.5 6.2v17C18 32.8 13 31 7 30.6zm34 0c-5.8.2-11 2.4-15.5 6.2v17C30 32.8 35 31 41 30.6z" fill="currentColor" />
            <path d="M2.5 19.5V35c7.7 0 14.7 1.8 21.5 5.6C30.8 36.8 37.8 35 45.5 35V19.5" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          MindReps
        </div>
        <section className="study-panel">{children}</section>
      </div>
    </main>
  )
}

function PasswordField({ confirm = false, signup = false }: { confirm?: boolean, signup?: boolean }) {
  const [visible, setVisible] = useState(false)
  const id = confirm ? 'confirmPassword' : 'password'
  const action = visible ? 'Hide' : 'Show'
  return (
    <div>
      <label htmlFor={id}>{confirm ? 'Confirm password' : 'Password'}</label>
      <div className="study-password">
        <input id={id} name={id} type={visible ? 'text' : 'password'} required
          minLength={signup ? 8 : undefined} autoComplete={signup ? 'new-password' : 'current-password'}
          aria-describedby={signup && !confirm ? 'password-help' : undefined} />
        <button type="button" onClick={() => setVisible(!visible)}
          aria-label={action + (confirm ? ' confirmation password' : ' password')}>
          <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
            <circle cx="12" cy="12" r="3" />
            {visible && <path d="M3 3l18 18" />}
          </svg>
        </button>
      </div>
      {signup && !confirm && <p id="password-help">Use at least 8 characters.</p>}
    </div>
  )
}

export function AuthScreen({ mode }: { mode: 'login' | 'signup' }) {
  return <AuthForm key={mode} signup={mode === 'signup'} />
}

function AuthForm({ signup }: { signup: boolean }) {
  const { signIn, signUp, error } = useAuth()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [confirmation, setConfirmation] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const fields = new FormData(form)
    const email = String(fields.get('email')).trim()
    const password = String(fields.get('password'))
    if (signup && password !== fields.get('confirmPassword')) {
      setMessage('Passwords don’t match. Enter the same password in both fields.')
      form.querySelector<HTMLInputElement>('#confirmPassword')?.focus()
      return
    }
    if (error) {
      setMessage(error)
      return
    }
    setBusy(true)
    setMessage('')
    try {
      if (signup) {
        await signUp(email, password)
        setConfirmation(email)
      } else {
        await signIn(email, password)
      }
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  if (confirmation) {
    return (
      <Layout>
        <div role="status">
          <h1>Check your email</h1>
          <p>Look for a confirmation link at <strong>{confirmation}</strong>. Follow it to finish creating your account.</p>
        </div>
        <Link className="study-action" to="/login">Back to sign in</Link>
      </Layout>
    )
  }

  return (
    <Layout>
      <h1>{signup ? 'Create your account' : 'Welcome back'}</h1>
      <p>{signup ? 'Turn your history notes into practice questions.' : 'Sign in to continue studying.'}</p>
      <form onSubmit={submit} onInput={() => setMessage('')}>
        <div>
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required />
        </div>
        <PasswordField signup={signup} />
        {signup && <PasswordField signup confirm />}
        {message && <p role="alert">{message}</p>}
        <button className="study-action" type="submit" disabled={busy}>
          {signup ? (busy ? 'Creating account…' : 'Create account') : (busy ? 'Signing in…' : 'Sign in')}
        </button>
      </form>
      <p className="study-switch">
        {signup ? 'Already have an account? ' : 'New to MindReps? '}
        <Link to={signup ? '/login' : '/signup'}>{signup ? 'Sign in' : 'Create account'}</Link>
      </p>
    </Layout>
  )
}

export function Dashboard() {
  const { user, signOut } = useAuth()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function logout() {
    setBusy(true)
    setMessage('')
    try {
      // A backend outage must not lock a student into the browser session.
      if (user) await connectionRequest(user.id, 'DELETE').catch(() => {})
      await signOut()
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : 'Couldn’t sign out. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Layout dashboard>
      {user && !busy && <>
        <StudyLibrary userId={user.id} />
        <SessionConnection userId={user.id} />
      </>}
      {message && <p role="alert">{message}</p>}
      <footer className="study-account">
        <span><span className="sr-only">Signed in as </span><span>{user?.email}</span></span>
        <button type="button" onClick={logout} disabled={busy}>
          {busy ? 'Signing out…' : 'Sign out'}
        </button>
      </footer>
    </Layout>
  )
}
