import { describe, expect, it } from 'vitest'
import { validateSupabaseConfig } from '../src/lib/supabase'

describe('Supabase browser configuration', () => {
  it('rejects the example project URL even when a key was supplied', () => {
    expect(validateSupabaseConfig('https://your-project-ref.supabase.co', undefined)).toMatch(/valid VITE_SUPABASE_URL/)
  })

  it('accepts a valid HTTPS URL only when a public key is present', () => {
    expect(validateSupabaseConfig('https://example.invalid', '')).toMatch(/VITE_SUPABASE_ANON_KEY/)
    expect(validateSupabaseConfig('https://example.invalid', undefined)).toMatch(/VITE_SUPABASE_ANON_KEY/)
  })

  it('rejects modern secret keys and legacy service-role JWTs from browser configuration', () => {
    expect(validateSupabaseConfig('https://example.invalid', 'sb_secret_')).toMatch(/Never use a secret or service-role key/)
    const payload = btoa(JSON.stringify({ role: 'service_role' }))
    expect(validateSupabaseConfig('https://example.invalid', `header.${payload}.unsigned-test-only`)).toMatch(/Never use a secret or service-role key/)
  })

  it('recognizes a legacy anon JWT by its public role claim', () => {
    const payload = btoa(JSON.stringify({ role: 'anon' }))
    expect(validateSupabaseConfig('https://example.invalid', `header.${payload}.unsigned-test-only`)).toBeNull()
  })

  it('permits local Supabase URLs for development', () => {
    expect(validateSupabaseConfig('http://localhost:54321', undefined)).toMatch(/VITE_SUPABASE_ANON_KEY/)
    expect(validateSupabaseConfig('ftp://localhost:54321', undefined)).toMatch(/valid VITE_SUPABASE_URL/)
  })
})
