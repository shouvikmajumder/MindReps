import { loadEnv } from 'vite'

function isPublic(key) {
  if (key.startsWith('sb_publishable_')) return true
  // Older Supabase projects use a JWT for the public anon key.
  try {
    return JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role === 'anon'
  } catch {
    return false
  }
}

export function project(mode) {
  const settings = loadEnv(mode, process.cwd(), 'VITE_SUPABASE_')
  const url = settings.VITE_SUPABASE_URL?.trim() ?? ''
  const key = settings.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ?? ''
  if (key && !isPublic(key)) throw new Error('Use a Supabase publishable or anon key only.')
  if (url && (!URL.canParse(url) || new URL(url).protocol !== 'https:')) {
    throw new Error('Expected an HTTPS Supabase URL.')
  }
  return { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key }
}
