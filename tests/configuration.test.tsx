import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('browser configuration gate', () => {
  it('explains how to configure Supabase when public client settings are missing', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '')
    vi.resetModules()
    const { default: App } = await import('../src/app/App')
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Connect your library.' })).toBeInTheDocument()
    expect(screen.getByText(/copy/i)).toHaveTextContent('.env.local')
    expect(screen.getByText(/never add a service-role or secret key/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /sign in/i })).not.toBeInTheDocument()
  })
})
