# KeyE. database ER diagram

```mermaid
erDiagram
    AUTH_USERS ||--o{ SONGS : owns
    AUTH_USERS ||--o{ SONG_VERSIONS : owns
    AUTH_USERS ||--o{ KEYBOARD_STYLES : owns
    AUTH_USERS ||--o{ VERSION_STYLES : owns
    SONGS ||--o{ SONG_VERSIONS : has
    SONG_VERSIONS ||--o{ VERSION_STYLES : uses
    KEYBOARD_STYLES ||--o{ VERSION_STYLES : referenced_by

    AUTH_USERS {
        uuid id PK
    }
    SONGS {
        uuid id PK
        uuid owner_id FK
        text original_title
        text language
        text transliterated_title
        text_array alternate_titles
        text artist_composer
        text notes
        boolean is_favorite
        timestamptz created_at
        timestamptz updated_at
    }
    SONG_VERSIONS {
        uuid id PK
        uuid owner_id FK
        uuid song_id FK
        text version_name
        text musical_key
        text mode
        int tempo_bpm
        text time_signature
        text notes
        int sort_order
        timestamptz created_at
        timestamptz updated_at
    }
    KEYBOARD_STYLES {
        uuid id PK
        uuid owner_id FK
        text style_name
        text category
        text storage_type
        text location_category
        text folder_name
        int bank_number
        int slot_number
        text location_details
        text notes
        timestamptz created_at
        timestamptz updated_at
    }
    VERSION_STYLES {
        uuid id PK
        uuid owner_id FK
        uuid song_version_id FK
        uuid keyboard_style_id FK
        int tempo_override_bpm
        text notes
        int sort_order
        timestamptz created_at
        timestamptz updated_at
    }
```

`song_versions (song_id, owner_id)` references `songs (id, owner_id)`. `version_styles (song_version_id, owner_id)` references `song_versions (id, owner_id)`, and `(keyboard_style_id, owner_id)` references `keyboard_styles (id, owner_id)`. These composite foreign keys, backed by unique `(id, owner_id)` keys, enforce ownership agreement across relationships. The migration defines `version_styles_unique_attachment` as a unique constraint on `(song_version_id, keyboard_style_id)`, preventing the same reusable style from being attached twice to one version.
