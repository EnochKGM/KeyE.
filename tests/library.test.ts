import { describe, expect, it, vi } from 'vitest'
import { deleteAssignment, deleteSong, friendlyDatabaseError, saveAssignment } from '../src/lib/library'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../src/lib/database.types'

function chainClient(result: { data?: unknown; error?: unknown } = { error: null }) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {}
  for (const method of ['delete', 'insert', 'select', 'eq', 'single']) {
    chain[method] = vi.fn(() => method === 'single' ? Promise.resolve(result) : chain)
  }
  const client = { from: vi.fn(() => chain) } as unknown as SupabaseClient<Database>
  return { client, chain, from: vi.mocked(client.from) }
}

describe('Supabase library service', () => {
  it('scopes assignment deletion by row ID and authenticated owner ID', async () => {
    const { client, chain, from } = chainClient()
    await deleteAssignment(client, 'user-a', 'assignment-a')
    expect(from).toHaveBeenCalledWith('version_styles')
    expect(chain.delete).toHaveBeenCalledOnce()
    expect(chain.eq).toHaveBeenNthCalledWith(1, 'id', 'assignment-a')
    expect(chain.eq).toHaveBeenNthCalledWith(2, 'owner_id', 'user-a')
  })

  it('scopes song deletion by row ID and authenticated owner ID', async () => {
    const { client, chain } = chainClient()
    await deleteSong(client, 'user-a', 'song-a')
    expect(chain.eq).toHaveBeenNthCalledWith(1, 'id', 'song-a')
    expect(chain.eq).toHaveBeenNthCalledWith(2, 'owner_id', 'user-a')
  })

  it('leaves ownership assignment to auth.uid and database defaults for inserted links', async () => {
    const { client, chain } = chainClient({ data: { id: 'assignment-a' }, error: null })
    const input = { song_version_id: 'version-a', keyboard_style_id: 'style-a', tempo_override_bpm: 105 }
    await saveAssignment(client, input)
    expect(chain.insert).toHaveBeenCalledWith(input)
    expect(chain.insert.mock.calls[0][0]).not.toHaveProperty('owner_id')
  })

  it('maps integrity and authorization failures to non-sensitive messages', () => {
    expect(friendlyDatabaseError({ code: '23505', message: 'duplicate key value violates unique constraint' })).toMatch(/already linked/i)
    expect(friendlyDatabaseError({ code: '42501', message: 'policy expression details' })).toMatch(/permission/i)
    expect(friendlyDatabaseError({ message: 'private internal detail' })).not.toContain('private internal detail')
  })
})
