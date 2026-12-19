import '@testing-library/jest-dom/vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { App } from './App'
import { SAMPLE_KEY } from './connection'

const auth = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
  onAuthStateChange: vi.fn(),
}))
vi.mock('./supabase', () => ({ supabase: { auth } }))

const email = 'student@example.com'
const password = 'example123'
const session = { user: { id: 'student', email } }

function start(path: string, restored = false) {
  auth.onAuthStateChange.mockImplementation(callback => {
    callback('INITIAL_SESSION', restored ? session : null)
    return { data: { subscription: { unsubscribe: vi.fn() } } }
  })
  render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)
  return userEvent.setup()
}

async function enterCredentials(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Email'), email)
  await user.type(screen.getByLabelText('Password'), password)
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

it('redirects guests and responds to sign-in and sign-out events', async () => {
  const user = start('/dashboard')
  const emit = auth.onAuthStateChange.mock.calls[0][0]
  auth.signInWithPassword.mockImplementation(async () => {
    emit('SIGNED_IN', session)
    return { error: null }
  })
  auth.signOut.mockImplementation(async () => {
    emit('SIGNED_OUT', null)
    return { error: null }
  })
  await enterCredentials(user)
  await user.keyboard('{Enter}')
  expect(auth.signInWithPassword).toHaveBeenCalledWith({email, password})
  expect(await screen.findByText(email)).toBeVisible()
  await user.click(screen.getByText('Sign out'))
  expect(await screen.findByText('Welcome back')).toBeVisible()
  expect(screen.queryByText(email)).toBeNull()
})

it('restores a session on a fresh visit', () => {
  start('/login', true)
  expect(screen.getByText(email)).toBeVisible()
})

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const keyField = () => screen.getByLabelText('OpenAI API key')

it('previews a masked sample locally and clears it on disconnect', async () => {
  const user = start('/dashboard', true)
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  const save = vi.spyOn(Storage.prototype, 'setItem')
  expect(button('Connect OpenAI')).toBeDisabled()
  await user.click(button('Use sample key'))
  expect(keyField()).toHaveValue(SAMPLE_KEY)
  expect(keyField()).toHaveAttribute('type', 'password')
  await user.click(button('Show API key'))
  expect(keyField()).toHaveAttribute('type', 'text')
  await user.click(button('Hide API key'))
  await user.click(button('Connect OpenAI'))
  expect(button(/Checking/)).toBeDisabled()
  expect(await screen.findByText('OpenAI connected')).toBeVisible()
  expect(screen.queryByDisplayValue(SAMPLE_KEY)).toBeNull()
  await user.click(button('Disconnect'))
  expect(keyField()).toHaveValue('')
  expect(fetch).not.toHaveBeenCalled()
  expect(save).not.toHaveBeenCalled()
})

it('rejects non-sample input without echoing it or sending it anywhere', async () => {
  const user = start('/dashboard', true)
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  await user.type(keyField(), 'other-input')
  await user.click(button('Connect OpenAI'))
  expect(screen.getByRole('alert')).toHaveTextContent(/sample/i)
  expect(document.body).not.toHaveTextContent('other-input')
  expect(keyField()).toHaveValue('')
  expect(fetch).not.toHaveBeenCalled()
})

it('recovers from a simulated outage and resets on a change of user', async () => {
  const user = start('/dashboard', true)
  await user.click(button('Try a temporary error'))
  await user.click(button('Connect OpenAI'))
  await user.click(await screen.findByRole('button', { name: 'Retry' }))
  expect(await screen.findByText('OpenAI connected')).toBeVisible()
  const emit = auth.onAuthStateChange.mock.calls[0][0]
  act(() => emit('SIGNED_IN', {user: { id: 'another', email: 'another@example.com' }}))
  expect(keyField()).toHaveValue('')
  expect(screen.queryByText('OpenAI connected')).toBeNull()
})

it('checks matching passwords, sends a confirmation redirect and waits for verification', async () => {
  const user = start('/login')
  await user.click(screen.getByText('Create account'))
  await enterCredentials(user)
  const confirm = screen.getByLabelText('Confirm password')
  await user.type(confirm, password.slice(0, -1))
  await user.click(screen.getByText('Create account'))
  expect(screen.getByRole('alert')).toHaveTextContent(/don’t match/)
  expect(auth.signUp).not.toHaveBeenCalled()
  await user.type(confirm, '3')
  auth.signUp.mockResolvedValue({error: null})
  await user.click(screen.getByText('Create account'))
  expect(auth.signUp).toHaveBeenCalledWith({email, password, options: {emailRedirectTo: location.origin + '/login'}})
  expect(await screen.findByText('Check your email')).toBeVisible()
  expect(screen.queryByText('Sign out')).toBeNull()
})

it('allows retry after credential and connection errors', async () => {
  const user = start('/login')
  auth.signInWithPassword.mockResolvedValueOnce({error: {code: 'invalid_credentials'}})
    .mockRejectedValueOnce(new Error('offline'))
  await enterCredentials(user)
  await user.click(screen.getByLabelText('Show password'))
  expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text')
  await user.click(screen.getByText('Sign in'))
  expect(screen.getByRole('alert')).toHaveTextContent(/Incorrect email/)
  await user.click(screen.getByText('Sign in'))
  expect(screen.getByRole('alert')).toHaveTextContent(/connection/)
  expect(screen.getByText('Sign in')).toBeEnabled()
})

it('prevents repeated submissions while waiting for authentication', async () => {
  const user = start('/login')
  auth.signInWithPassword.mockReturnValue(new Promise(() => {}))
  await enterCredentials(user)
  await user.keyboard('{Enter}{Enter}')
  expect(screen.getByText('Signing in…')).toBeDisabled()
  expect(auth.signInWithPassword).toHaveBeenCalledTimes(1)
})

it('explains expired confirmation links', () => {
  start('/login#error=access_denied&error_code=otp_expired')
  expect(screen.getByRole('alert')).toHaveTextContent(/expired/)
})
