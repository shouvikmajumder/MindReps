import { supabase } from './supabase'

const errors: Record<number, string> = {
  401: 'Session expired. Sign in again.',
  403: 'Check your OpenAI key permissions.',
  409: 'Connection changed. Refresh to check its status.',
  422: 'Invalid OpenAI key. Check the key and try again.',
  429: 'Check your OpenAI usage limits or try again later.',
}

export async function connectionRequest(userId: string, method: 'GET' | 'PUT' | 'DELETE', key?: string) {
  const session = (await supabase?.auth.getSession())?.data.session
  if (!session || session.user.id !== userId) throw new Error(errors[401])
  const response = await fetch('/api/v1/openai', {
    method,
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
    },
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
    body: method === 'PUT' ? JSON.stringify({ api_key: key }) : undefined,
  }).catch(() => null)
  if (!response?.ok) {
    throw new Error(errors[response?.status ?? 0] ?? 'Service unavailable. Try again later.')
  }
  const result = await response.json()
  if (typeof result.connected !== 'boolean') throw new Error('Unexpected connection status.')
  return result.connected as boolean
}
