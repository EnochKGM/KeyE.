export type SongRow = {
  id: string
  owner_id: string
  original_title: string
  language: 'ta' | 'kn' | 'te' | 'en' | 'other'
  transliterated_title: string | null
  alternate_titles: string[]
  artist_composer: string | null
  notes: string | null
  is_favorite: boolean
  created_at: string
  updated_at: string
}

export type SongVersionRow = {
  id: string
  owner_id: string
  song_id: string
  version_name: string
  musical_key: string | null
  mode: string | null
  tempo_bpm: number | null
  time_signature: string | null
  notes: string | null
  sort_order: number
  created_at: string
  updated_at: string
}

export type KeyboardStyleRow = {
  id: string
  owner_id: string
  style_name: string
  category: string | null
  storage_type: string | null
  location_category: string | null
  folder_name: string | null
  bank_number: number | null
  slot_number: number | null
  location_details: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

export type VersionStyleRow = {
  id: string
  owner_id: string
  song_version_id: string
  keyboard_style_id: string
  tempo_override_bpm: number | null
  notes: string | null
  sort_order: number
  created_at: string
  updated_at: string
}

type Table<Row, Insert, Update = Partial<Insert>> = {
  Row: Row
  Insert: Insert
  Update: Update
  Relationships: []
}

type SongInsert = Partial<Omit<SongRow, 'id' | 'created_at' | 'updated_at'>> & Pick<SongRow, 'original_title'>
type SongVersionInsert = Partial<Omit<SongVersionRow, 'id' | 'created_at' | 'updated_at'>> & Pick<SongVersionRow, 'song_id' | 'version_name'>
type KeyboardStyleInsert = Partial<Omit<KeyboardStyleRow, 'id' | 'created_at' | 'updated_at'>> & Pick<KeyboardStyleRow, 'style_name'>
type VersionStyleInsert = Partial<Omit<VersionStyleRow, 'id' | 'created_at' | 'updated_at'>> & Pick<VersionStyleRow, 'song_version_id' | 'keyboard_style_id'>

export type Database = {
  public: {
    Tables: {
      songs: Table<SongRow, SongInsert>
      song_versions: Table<SongVersionRow, SongVersionInsert>
      keyboard_styles: Table<KeyboardStyleRow, KeyboardStyleInsert>
      version_styles: Table<VersionStyleRow, VersionStyleInsert>
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
