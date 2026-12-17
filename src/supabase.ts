import { createClient } from '@supabase/supabase-js'

function configureClient() {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim()
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  if (!url || !key) return null
  try {
    return createClient(url, key)
  } catch {
    return null
  }
}

export const supabase = configureClient()
