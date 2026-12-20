import '@testing-library/jest-dom/vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { App } from './App'

vi.mock('./StudyLibrary', () => ({ StudyLibrary: () => null }))

const auth = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  getSession: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
  onAuthStateChange: vi.fn(),
}))
vi.mock('./supabase', () => ({ supabase: { auth } }))

const email = 'student@example.com'
const password = 'example123'
const session = { user: { id: 'student', email } }

function start(path: string, restored = false) {
  auth.getSession.mockResolvedValue({ data: { session: { ...session, access_token: 'fake' } } })
  vi.stubGlobal('fetch', vi.fn(async (_url, options) => ({
    ok: true, json: async () => ({ connected: options.method === 'PUT' }),
  })))
  auth.onAuthStateChange.mockImplementation(callback => {
    callback('INITIAL_SESSION', restored ? session : null)
    return { data: { subscription: { unsubscribe: vi.fn() } } }
  })
  render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)
  if (restored) screen.getByText(/OpenAI connection/).click()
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

it('connects with the current token and disconnects without storing the key', async () => {
  const user = start('/dashboard', true)
  const field = await screen.findByLabelText('OpenAI API key')
  const save = vi.spyOn(Storage.prototype, 'setItem')
  expect(button('Connect OpenAI')).toBeDisabled()
  await user.type(field, 'fake-key')
  expect(field).toHaveAttribute('type', 'password')
  await user.click(button('Show API key'))
  expect(field).toHaveAttribute('type', 'text')
  await user.click(button('Hide API key'))
  await user.click(field)
  await user.keyboard('{Enter}')
  expect(await screen.findByText('OpenAI connected')).toBeVisible()
  expect(fetch).toHaveBeenCalledWith('/api/v1/openai', expect.objectContaining({
    headers: expect.objectContaining({Authorization: 'Bearer fake'}),
    method: 'PUT', body: JSON.stringify({ api_key: 'fake-key' }),
  }))
  expect(field).toHaveValue('')
  await user.click(button('Disconnect'))
  expect(await screen.findByText('Connect OpenAI')).toBeVisible()
  expect(save).not.toHaveBeenCalled()
})

it('restores a connection and keeps it after an invalid replacement', async () => {
  const user = start('/dashboard', true)
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({ connected: true }))
    .mockResolvedValueOnce(new Response(null, { status: 422 }))
  await screen.findByText('OpenAI connected')
  await user.type(keyField(), 'incorrect')
  await user.click(button('Replace key'))
  expect(await screen.findByRole('alert')).toHaveTextContent('Invalid OpenAI key')
  expect(keyField()).toHaveValue('')
  expect(button('Disconnect')).toBeEnabled()
})

it('clears the field on an outage and accepts a retry', async () => {
  const user = start('/dashboard', true)
  await screen.findByLabelText('OpenAI API key')
  vi.mocked(fetch).mockRejectedValueOnce(new Error('offline'))
  await user.type(keyField(), 'fake{Enter}')
  expect(await screen.findByRole('alert')).toHaveTextContent('Service unavailable')
  expect(keyField()).toHaveValue('')
  await user.type(keyField(), 'fake{Enter}')
  expect(await screen.findByText('OpenAI connected')).toBeVisible()
})

it('requests cleanup before logout and resets on same-user sign-in', async () => {
  const user = start('/dashboard', true)
  const emit = auth.onAuthStateChange.mock.calls[0][0]
  await user.type(await screen.findByLabelText('OpenAI API key'), 'fake{Enter}')
  await screen.findByText('OpenAI connected')
  vi.mocked(fetch).mockRejectedValueOnce(new Error('offline'))
  auth.signOut.mockImplementation(async () => {
    expect(fetch).toHaveBeenLastCalledWith('/api/v1/openai', expect.objectContaining({ method: 'DELETE' }))
    emit('SIGNED_OUT', null)
    return { error: null }
  })
  await user.click(screen.getByText('Sign out'))
  await screen.findByText('Welcome back')
  act(() => emit('SIGNED_IN', session))
  expect(await screen.findByLabelText('OpenAI API key')).toHaveValue('')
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

it('drops unsubmitted input when another student signs in', async () => {
  const user = start('/dashboard', true)
  await user.type(await screen.findByLabelText('OpenAI API key'), 'private-draft')
  const next = { user: { id: 'other', email: 'other@example.com' }, access_token: 'other' }
  auth.getSession.mockResolvedValue({ data: { session: next } })
  const emit = auth.onAuthStateChange.mock.calls[0][0]
  act(() => emit('SIGNED_IN', next))
  expect(await screen.findByLabelText('OpenAI API key')).toHaveValue('')
  expect(fetch).toHaveBeenLastCalledWith('/api/v1/openai', expect.objectContaining({
    headers: expect.objectContaining({ Authorization: 'Bearer other' }),
  }))
})
