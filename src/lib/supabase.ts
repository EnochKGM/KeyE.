import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

const isValidUrl = (value: string | undefined) => {
  if (!value) return false
  try {
    const parsed = new URL(value)
    const isLocalhost = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'
    const hasSecureProtocol = parsed.protocol === 'https:' || (parsed.protocol === 'http:' && isLocalhost)
    const isPlaceholder = parsed.hostname.includes('your-project-ref') || parsed.hostname.startsWith('your-')
    return hasSecureProtocol && !isPlaceholder
  } catch {
    return false
  }
}

export function validateSupabaseConfig(projectUrl: string | undefined, publicKey: string | undefined) {
  if (!isValidUrl(projectUrl)) return 'Add a valid VITE_SUPABASE_URL to your local environment file.'
  if (!isValidBrowserKey(publicKey)) return 'Use a Supabase publishable key or legacy anon key in VITE_SUPABASE_ANON_KEY. Never use a secret or service-role key in the browser.'
  return null
}

function isValidBrowserKey(value: string | undefined) {
  if (!value || value.length < 20 || value.startsWith('your-') || value.startsWith('sb_secret_')) return false
  if (value.startsWith('sb_publishable_')) return true

  const segments = value.split('.')
  if (segments.length !== 3) return false
  try {
    const payload = segments[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = payload.padEnd(payload.length + ((4 - payload.length % 4) % 4), '=')
    return JSON.parse(atob(padded)).role === 'anon'
  } catch {
    return false
  }
}

export const supabaseConfigError = validateSupabaseConfig(url, key)

export const supabase = supabaseConfigError
  ? null
  : createClient<Database>(url!, key!, {
      auth: {
        autoRefreshToken: true,
        detectSessionInUrl: true,
        persistSession: true,
      },
    })
