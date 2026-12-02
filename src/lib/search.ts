import type { KeyboardStyleRow, SongRow, SongVersionRow, VersionStyleRow } from './database.types'

export type SongFilters = {
  language?: string
  musicalKey?: string
  timeSignature?: string
  bpmMin?: number
  bpmMax?: number
  favoritesOnly?: boolean
  sort?: 'title' | 'tempo' | 'recent'
}

const normalize = (value: string | null | undefined) => (value ?? '').normalize('NFC').toLocaleLowerCase()

export function songSearchText(song: SongRow, versions: SongVersionRow[], assignments: VersionStyleRow[], styles: KeyboardStyleRow[]) {
  const versionIds = new Set(versions.map((version) => version.id))
  const relevantAssignments = assignments.filter((assignment) => versionIds.has(assignment.song_version_id))
  const styleIds = new Set(relevantAssignments.map((assignment) => assignment.keyboard_style_id))
  const relevantStyles = styles.filter((style) => styleIds.has(style.id))
  return normalize([
    song.original_title, song.transliterated_title, ...song.alternate_titles, song.language,
    song.artist_composer, song.notes,
    ...versions.flatMap((version) => [version.version_name, version.musical_key, version.mode, version.tempo_bpm?.toString(), version.time_signature, version.notes]),
    ...relevantAssignments.flatMap((assignment) => [assignment.tempo_override_bpm?.toString(), assignment.notes]),
    ...relevantStyles.flatMap((style) => [style.style_name, style.category, style.storage_type, style.location_category, style.folder_name, style.bank_number?.toString(), style.slot_number?.toString(), style.location_details, style.notes]),
  ].join(' '))
}

export function filterAndSortSongs(songs: SongRow[], versions: SongVersionRow[], assignments: VersionStyleRow[], styles: KeyboardStyleRow[], search: string, filters: SongFilters = {}) {
  const query = normalize(search.trim())
  const matching = songs.filter((song) => {
    const songVersions = versions.filter((version) => version.song_id === song.id)
    if (query && !songSearchText(song, songVersions, assignments, styles).includes(query)) return false
    if (filters.language && song.language !== filters.language) return false
    if (filters.favoritesOnly && !song.is_favorite) return false
    if (filters.musicalKey && !songVersions.some((version) => version.musical_key === filters.musicalKey)) return false
    if (filters.timeSignature && !songVersions.some((version) => version.time_signature === filters.timeSignature)) return false
    if (filters.bpmMin !== undefined || filters.bpmMax !== undefined) {
      const hasTempo = songVersions.some((version) => version.tempo_bpm !== null &&
        (filters.bpmMin === undefined || version.tempo_bpm >= filters.bpmMin) &&
        (filters.bpmMax === undefined || version.tempo_bpm <= filters.bpmMax))
      if (!hasTempo) return false
    }
    return true
  })

  const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true })
  return matching.sort((a, b) => {
    if (filters.sort === 'title') return collator.compare(a.original_title, b.original_title)
    if (filters.sort === 'tempo') {
      const firstTempo = (song: SongRow) => versions.filter((version) => version.song_id === song.id).map((version) => version.tempo_bpm).filter((value): value is number => value !== null).sort((x, y) => x - y)[0] ?? Number.MAX_SAFE_INTEGER
      return firstTempo(a) - firstTempo(b) || collator.compare(a.original_title, b.original_title)
    }
    return b.created_at.localeCompare(a.created_at)
  })
}

export function styleSearchText(style: KeyboardStyleRow, versions: SongVersionRow[], assignments: VersionStyleRow[], songs: SongRow[]) {
  const relatedAssignments = assignments.filter((assignment) => assignment.keyboard_style_id === style.id)
  const usedVersionIds = new Set(relatedAssignments.map((assignment) => assignment.song_version_id))
  const usedVersions = versions.filter((version) => usedVersionIds.has(version.id))
  const usedSongIds = new Set(usedVersions.map((version) => version.song_id))
  const usedSongs = songs.filter((song) => usedSongIds.has(song.id))
  return normalize([
    style.style_name, style.category, style.storage_type, style.location_category,
    style.folder_name, style.bank_number?.toString(), style.slot_number?.toString(), style.location_details, style.notes,
    ...relatedAssignments.flatMap((assignment) => [assignment.tempo_override_bpm?.toString(), assignment.notes]),
    ...usedVersions.flatMap((version) => [version.version_name, version.musical_key, version.tempo_bpm?.toString(), version.time_signature, version.notes]),
    ...usedSongs.flatMap((song) => [song.original_title, song.transliterated_title, ...song.alternate_titles, song.artist_composer]),
  ].join(' '))
}
