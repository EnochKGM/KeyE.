import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient, User } from '@supabase/supabase-js'
import type { Database, SongRow } from '../src/lib/database.types'
import type { LibrarySnapshot } from '../src/lib/library'
import LibraryApp from '../src/features/library/LibraryApp'

const mocks = vi.hoisted(() => ({
  deleteAssignment: vi.fn(),
  deleteSong: vi.fn(),
  deleteStyle: vi.fn(),
  deleteVersion: vi.fn(),
  friendlyDatabaseError: vi.fn((error: { message?: string }) => error.message ?? 'Something went wrong.'),
  loadLibrary: vi.fn(),
  saveAssignment: vi.fn(),
  saveSong: vi.fn(),
  saveStyle: vi.fn(),
  saveVersion: vi.fn(),
}))

vi.mock('../src/lib/library', () => ({ ...mocks }))

const song: SongRow = {
  id: 'song-1', owner_id: 'user-1', original_title: 'Test song', language: 'en', transliterated_title: null,
  alternate_titles: [], artist_composer: null, notes: null, is_favorite: false,
  created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
}
const emptyLibrary: LibrarySnapshot = { songs: [], versions: [], styles: [], assignments: [] }
const oneSongLibrary: LibrarySnapshot = { ...emptyLibrary, songs: [song] }
const user = { id: 'user-1', email: 'singer@example.com' } as User

function renderLibrary() {
  return render(<LibraryApp
    client={{} as SupabaseClient<Database>}
    user={user}
    theme="dark"
    onThemeChange={vi.fn()}
    onSignOut={vi.fn()}
    onPasswordRecovery={vi.fn()}
  />)
}

function startCreateSong() {
  fireEvent.click(screen.getAllByRole('button', { name: /^Add a song$/ })[0])
  fireEvent.change(screen.getByLabelText('Original title'), { target: { value: 'New song' } })
  return screen.getByRole('button', { name: /^Add song$/ })
}

describe('LibraryApp mutation reliability', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.loadLibrary.mockResolvedValue(emptyLibrary)
    mocks.saveSong.mockResolvedValue({ id: 'new-song' })
  })

  it('reports a database mutation failure and re-enables mutation controls', async () => {
    mocks.loadLibrary.mockResolvedValue(oneSongLibrary)
    mocks.saveSong.mockRejectedValue(new Error('Database write failed.'))
    renderLibrary()
    await screen.findByText('Test song')

    const submit = startCreateSong()
    fireEvent.click(submit)

    expect(await screen.findByRole('alert')).toHaveTextContent('Database write failed.')
    expect(screen.getByRole('button', { name: /^Add song$/ })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Add to favourites' })).toBeEnabled()
    expect(mocks.loadLibrary).toHaveBeenCalledTimes(1)
  })

  it('reports a successful write after a successful refresh and closes the form', async () => {
    mocks.loadLibrary.mockResolvedValueOnce(emptyLibrary).mockResolvedValueOnce(emptyLibrary)
    renderLibrary()
    await screen.findByText('Start with a song.')

    fireEvent.click(startCreateSong())

    expect(await screen.findByRole('status')).toHaveTextContent('Song added')
    await waitFor(() => expect(screen.queryByLabelText('Original title')).not.toBeInTheDocument())
    expect(mocks.loadLibrary).toHaveBeenCalledTimes(2)
  })

  it('keeps write success clear when refresh fails and retries only the refresh', async () => {
    mocks.loadLibrary.mockResolvedValueOnce(emptyLibrary).mockRejectedValueOnce(new Error('Read failed.')).mockResolvedValueOnce(oneSongLibrary)
    renderLibrary()
    await screen.findByText('Start with a song.')

    fireEvent.click(startCreateSong())

    expect(await screen.findByRole('status')).toHaveTextContent('Your change was saved, but the library could not be refreshed.')
    expect(screen.getByRole('button', { name: 'Retry refresh' })).toBeEnabled()
    await waitFor(() => expect(screen.queryByLabelText('Original title')).not.toBeInTheDocument())

    fireEvent.click(screen.getByRole('button', { name: 'Retry refresh' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Library refreshed.')
    expect(mocks.saveSong).toHaveBeenCalledTimes(1)
    expect(mocks.loadLibrary).toHaveBeenCalledTimes(3)
  })

  it('disables mutation controls while a write is active, blocks overlap, and restores controls after success', async () => {
    let finishWrite!: (value: unknown) => void
    mocks.loadLibrary.mockResolvedValue(oneSongLibrary)
    mocks.saveSong.mockImplementation(() => new Promise((resolve) => { finishWrite = resolve }))
    renderLibrary()
    await screen.findByText('Test song')

    const submit = startCreateSong()
    fireEvent.click(submit)

    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Add to favourites' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Delete Test song' })).toBeDisabled()
    expect(screen.getByRole('button', { name: /^Songs/ })).toBeEnabled()
    fireEvent.submit(screen.getByLabelText('Original title').closest('form')!)
    expect(mocks.saveSong).toHaveBeenCalledTimes(1)

    finishWrite({ id: 'new-song' })
    expect(await screen.findByRole('status')).toHaveTextContent('Song added')
    expect(screen.getByRole('button', { name: 'Add to favourites' })).toBeEnabled()
  })
})
