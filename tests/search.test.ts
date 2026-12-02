import { describe, expect, it } from 'vitest'
import type { KeyboardStyleRow, SongRow, SongVersionRow, VersionStyleRow } from '../src/lib/database.types'
import { filterAndSortSongs, styleSearchText } from '../src/lib/search'

const song: SongRow = {
  id: 'song-a', owner_id: 'user-a', original_title: 'அன்பே சிவம்', language: 'ta', transliterated_title: 'Anbe Sivam',
  alternate_titles: ['Love Is God'], artist_composer: 'Vidyasagar', notes: 'For Sunday service', is_favorite: true,
  created_at: '2026-01-02T00:00:00Z', updated_at: '2026-01-02T00:00:00Z',
}
const version: SongVersionRow = {
  id: 'version-a', owner_id: 'user-a', song_id: song.id, version_name: 'Live', musical_key: 'G', mode: 'Major', tempo_bpm: 98,
  time_signature: '4/4', notes: 'Gentle intro', sort_order: 0, created_at: song.created_at, updated_at: song.updated_at,
}
const style: KeyboardStyleRow = {
  id: 'style-a', owner_id: 'user-a', style_name: 'Warm Strings', category: 'Ballad', storage_type: 'USB', location_category: 'User',
  folder_name: 'Favorites', bank_number: 2, slot_number: 4, location_details: 'Second USB drive', notes: 'Soft pad', created_at: song.created_at, updated_at: song.updated_at,
}
const assignment: VersionStyleRow = {
  id: 'assignment-a', owner_id: 'user-a', song_version_id: version.id, keyboard_style_id: style.id, tempo_override_bpm: 102,
  notes: 'Use for the verse', sort_order: 0, created_at: song.created_at, updated_at: song.updated_at,
}

describe('library search and filters', () => {
  it('matches original Unicode titles, transliterations, alternate titles, and linked style locations', () => {
    const records = [song]
    for (const query of ['அன்பே', 'anbe sivam', 'love is god', 'second usb drive', 'warm strings', 'vidyasagar', 'gentle intro']) {
      expect(filterAndSortSongs(records, [version], [assignment], [style], query)).toHaveLength(1)
    }
  })

  it('applies language, musical key, meter, tempo, and favourite filters', () => {
    const records = [song]
    expect(filterAndSortSongs(records, [version], [assignment], [style], '', { language: 'ta', musicalKey: 'G', timeSignature: '4/4', bpmMin: 90, bpmMax: 100, favoritesOnly: true })).toHaveLength(1)
    expect(filterAndSortSongs(records, [version], [assignment], [style], '', { musicalKey: 'C' })).toHaveLength(0)
    expect(filterAndSortSongs([{ ...song, is_favorite: false }], [version], [assignment], [style], '', { favoritesOnly: true })).toHaveLength(0)
  })

  it('sorts title and tempo without mutating the caller collection', () => {
    const second: SongRow = { ...song, id: 'song-b', original_title: 'Aadi', created_at: '2026-01-03T00:00:00Z' }
    const songs = [song, second]
    expect(filterAndSortSongs(songs, [version], [], [], '', { sort: 'title' }).map((item) => item.id)).toEqual(['song-b', 'song-a'])
    expect(filterAndSortSongs(songs, [version, { ...version, id: 'version-b', song_id: 'song-b', tempo_bpm: 72 }], [], [], '', { sort: 'tempo' }).map((item) => item.id)).toEqual(['song-b', 'song-a'])
    expect(songs.map((item) => item.id)).toEqual(['song-a', 'song-b'])
  })

  it('searches style usage through linked song titles and arrangement metadata', () => {
    const value = styleSearchText(style, [version], [assignment], [song])
    expect(value).toContain('anbe sivam')
    expect(value).toContain('live')
    expect(value).toContain('98')
  })

  it('includes per-style assignment notes and tempo overrides in style lookup', () => {
    const assignmentWithCue = { ...assignment, tempo_override_bpm: 111, notes: 'Half-time chorus' }
    const value = styleSearchText(style, [version], [assignmentWithCue], [song])
    expect(value).toContain('111')
    expect(value).toContain('half-time chorus')
  })
})
