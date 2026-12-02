import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, KeyboardStyleRow, SongRow, SongVersionRow, VersionStyleRow } from './database.types'

export type LibrarySnapshot = {
  songs: SongRow[]
  versions: SongVersionRow[]
  styles: KeyboardStyleRow[]
  assignments: VersionStyleRow[]
}

export type SongInput = Pick<SongRow, 'original_title'> & Partial<Omit<SongRow, 'id' | 'owner_id' | 'created_at' | 'updated_at' | 'original_title'>>
export type VersionInput = Pick<SongVersionRow, 'song_id' | 'version_name'> & Partial<Omit<SongVersionRow, 'id' | 'owner_id' | 'created_at' | 'updated_at' | 'song_id' | 'version_name'>>
export type StyleInput = Pick<KeyboardStyleRow, 'style_name'> & Partial<Omit<KeyboardStyleRow, 'id' | 'owner_id' | 'created_at' | 'updated_at' | 'style_name'>>
export type AssignmentInput = Pick<VersionStyleRow, 'song_version_id' | 'keyboard_style_id'> & Partial<Pick<VersionStyleRow, 'tempo_override_bpm' | 'notes' | 'sort_order'>>

type Client = SupabaseClient<Database>

export function friendlyDatabaseError(error: { code?: string; message?: string }) {
  if (error.code === '23505') return 'That item is already linked or already exists.'
  if (error.code === '23503') return 'A related item is no longer available. Refresh and try again.'
  if (error.code === '23514' || error.code === '22P02') return 'One of those values is outside the allowed range.'
  if (error.code === '42501') return 'You do not have permission to make that change.'
  return 'The library could not complete that request. Please try again.'
}

export async function loadLibrary(client: Client, ownerId: string): Promise<LibrarySnapshot> {
  const [songs, versions, styles, assignments] = await Promise.all([
    client.from('songs').select('*').eq('owner_id', ownerId).order('created_at', { ascending: false }),
    client.from('song_versions').select('*').eq('owner_id', ownerId).order('sort_order'),
    client.from('keyboard_styles').select('*').eq('owner_id', ownerId).order('style_name'),
    client.from('version_styles').select('*').eq('owner_id', ownerId).order('sort_order'),
  ])
  const firstError = [songs.error, versions.error, styles.error, assignments.error].find(Boolean)
  if (firstError) throw firstError
  return {
    songs: songs.data ?? [],
    versions: versions.data ?? [],
    styles: styles.data ?? [],
    assignments: assignments.data ?? [],
  }
}

export async function saveSong(client: Client, ownerId: string, input: SongInput, id?: string) {
  const query = id
    ? client.from('songs').update(input).eq('id', id).eq('owner_id', ownerId)
    : client.from('songs').insert(input)
  const { data, error } = await query.select().single()
  if (error) throw error
  return data
}

export async function deleteSong(client: Client, ownerId: string, id: string) {
  const { error } = await client.from('songs').delete().eq('id', id).eq('owner_id', ownerId)
  if (error) throw error
}

export async function saveVersion(client: Client, ownerId: string, input: VersionInput, id?: string) {
  const query = id
    ? client.from('song_versions').update(input).eq('id', id).eq('owner_id', ownerId)
    : client.from('song_versions').insert(input)
  const { data, error } = await query.select().single()
  if (error) throw error
  return data
}

export async function deleteVersion(client: Client, ownerId: string, id: string) {
  const { error } = await client.from('song_versions').delete().eq('id', id).eq('owner_id', ownerId)
  if (error) throw error
}

export async function saveStyle(client: Client, ownerId: string, input: StyleInput, id?: string) {
  const query = id
    ? client.from('keyboard_styles').update(input).eq('id', id).eq('owner_id', ownerId)
    : client.from('keyboard_styles').insert(input)
  const { data, error } = await query.select().single()
  if (error) throw error
  return data
}

export async function deleteStyle(client: Client, ownerId: string, id: string) {
  const { error } = await client.from('keyboard_styles').delete().eq('id', id).eq('owner_id', ownerId)
  if (error) throw error
}

export async function saveAssignment(client: Client, input: AssignmentInput) {
  const { data, error } = await client.from('version_styles').insert(input).select().single()
  if (error) throw error
  return data
}

export async function deleteAssignment(client: Client, ownerId: string, id: string) {
  const { error } = await client.from('version_styles').delete().eq('id', id).eq('owner_id', ownerId)
  if (error) throw error
}
