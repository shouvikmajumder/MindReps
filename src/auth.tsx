import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { AuthError, User } from '@supabase/supabase-js'
import { supabase } from './supabase'

type Auth = {
  user: User | null
  error: string | null
  signIn(email: string, password: string): Promise<void>
  signUp(email: string, password: string): Promise<void>
  signOut(): Promise<void>
}

const AuthContext = createContext<Auth | null>(null)

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('Missing AuthProvider')
  return value
}

const configurationError = 'Authentication is unavailable. Check the Supabase project settings and restart the app.'

async function request(operation: (auth: NonNullable<typeof supabase>['auth']) => Promise<{error: AuthError | null}>) {
  if (!supabase) throw new Error(configurationError)
  const { error } = await operation(supabase.auth).catch(() => {
    throw new Error('Couldn’t connect. Check your connection and try again.')
  })
  if (!error) return
  switch (error.code) {
    case 'invalid_credentials':
      throw new Error('Incorrect email or password. Please try again.')
    case 'email_not_confirmed':
      throw new Error('Confirm your email before signing in.')
    case 'weak_password':
      throw new Error('Choose a stronger password and try again.')
    default:
      if (error.status === 429) throw new Error('Too many attempts. Please wait and try again.')
      throw new Error('Couldn’t complete your request. Check your connection and try again.')
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(supabase ? undefined : null)

  useEffect(() => {
    if (!supabase) return
    // INITIAL_SESSION arrives after Supabase restores storage or processes the verification link.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  if (user === undefined) return <p role="status" className="p-6 text-center">Restoring session…</p>

  return (
    <AuthContext.Provider value={{
      user,
      error: supabase ? null : configurationError,
      signIn: (email, password) => request(auth => auth.signInWithPassword({ email, password })),
      signUp: (email, password) => request(auth => auth.signUp({
        email, password, options: { emailRedirectTo: window.location.origin + '/login' },
      })),
      signOut: () => request(auth => auth.signOut({ scope: 'local' })),
    }}>
      {children}
    </AuthContext.Provider>
  )
}
