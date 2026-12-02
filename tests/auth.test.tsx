import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../src/lib/database.types'
import AuthScreen from '../src/features/auth/AuthScreen'

function makeClient() {
  return {
    auth: {
      signInWithPassword: vi.fn(),
      signUp: vi.fn(),
      resetPasswordForEmail: vi.fn(),
    },
  } as unknown as SupabaseClient<Database>
}

describe('authentication forms', () => {
  it('signs up with trimmed email and reports the email confirmation step', async () => {
    const client = makeClient()
    vi.mocked(client.auth.signUp).mockResolvedValue({ data: { user: null, session: null }, error: null })
    render(<AuthScreen client={client} />)
    fireEvent.click(screen.getByRole('button', { name: 'Create an account' }))
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: '  singer@example.com  ' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'long-password' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    await waitFor(() => expect(client.auth.signUp).toHaveBeenCalledWith({ email: 'singer@example.com', password: 'long-password' }))
    expect(await screen.findByRole('status')).toHaveTextContent(/check your inbox/i)
  })

  it('shows a safe login error instead of raw provider details', async () => {
    const client = makeClient()
    vi.mocked(client.auth.signInWithPassword).mockResolvedValue({ data: { user: null, session: null }, error: Object.assign(new Error('Invalid login credentials'), { name: 'AuthApiError', status: 400 }) as never })
    render(<AuthScreen client={client} />)
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'singer@example.com' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'long-password' } })
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/email and password do not match/i)
  })

  it('sends password-reset requests with the current site redirect and a non-enumerating notice', async () => {
    const client = makeClient()
    vi.mocked(client.auth.resetPasswordForEmail).mockResolvedValue({ data: {}, error: null })
    render(<AuthScreen client={client} />)
    fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }))
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'singer@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }))
    await waitFor(() => expect(client.auth.resetPasswordForEmail).toHaveBeenCalledWith('singer@example.com', { redirectTo: window.location.origin }))
    expect(await screen.findByRole('status')).toHaveTextContent(/if an account uses that email/i)
  })
})
