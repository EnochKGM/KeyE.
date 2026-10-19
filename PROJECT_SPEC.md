# KeyE. — Project specification

**Tagline:** Your songs. Your sound. Your library.

## Stage 1 — Repository assessment and proposed plan

The workspace contains only an unrelated Python exercise (`1.py`). It has no Git metadata, app framework, package/dependency manifest, database setup, or deployment configuration. `1.py` is preserved. There is no existing app architecture to extend. The proposed implementation is a private, responsive React + TypeScript application built with Vite, with Supabase Auth and PostgreSQL as its persistent source of truth.

### Proposed repository structure

```text
KeyE/
├── src/
│   ├── app/                 # App shell, routing, auth/session boundaries
│   ├── components/          # Shared controls, dialogs, layout, feedback
│   ├── features/
│   │   ├── auth/            # Sign-up, sign-in, recovery
│   │   ├── songs/           # Song list, detail, CRUD, filters
│   │   ├── versions/        # Version CRUD and style assignment
│   │   ├── styles/          # Reusable keyboard styles and usage lookup
│   │   └── data-transfer/   # JSON/CSV import, export, backup, restore
│   ├── lib/                 # Supabase client, validation, search helpers
│   ├── styles/              # CSS reset, tokens, theme, responsive rules
│   └── main.tsx
├── public/
├── supabase/
│   ├── migrations/          # Ordered SQL schema, indexes, constraints, RLS
│   └── config.toml          # Optional local Supabase CLI configuration
├── .env.example
├── .gitignore
├── index.html
├── package.json
├── README.md
├── PROJECT_SPEC.md
└── DATABASE_ERD.md
```

Use a small client-side router (or history-based routing if the app remains compact), Supabase's official JavaScript client, Lucide icons, and custom CSS design tokens. Use Instrument Serif for display and IBM Plex Mono for technical values; use a suitable sans-serif fallback for Neue Montreal unless the user supplies a properly licensed font file. Avoid bundling unlicensed font assets.

### Database design

The schema has four user-owned tables. `songs` owns song metadata; `song_versions` belongs to one song; `keyboard_styles` stores reusable location/style records; `version_styles` joins versions and styles and stores per-use overrides. Every table carries `owner_id` referencing `auth.users`. Composite `(id, owner_id)` unique keys and composite foreign keys enforce same-owner relationships in the database, including for join rows. Foreign-key deletion cascades from song to versions and from version/style to their join rows. A style cannot be deleted while a join refers to it unless those joins are explicitly removed (the migration should use `ON DELETE CASCADE` for join cleanup). Unique constraints should prevent duplicate style attachment to one version and duplicate sort positions only where practical; use stable IDs and explicit `sort_order` without requiring contiguous values.

Use `text` for original-script and free-text fields, preserving Tamil, Kannada, Telugu, and English Unicode without transliteration or normalization. `alternate_titles` can be `text[]`; language is a checked code (`ta`, `kn`, `te`, `en`, or `other`). Musical key, mode, category, storage type, and location category should be checked text values with documented allowed options or remain text where the user's vocabulary may vary. Validate BPM as a positive bounded integer, time signature as a constrained text value, and bank/slot as positive optional integers. Timestamps default to `now()` and update via a trigger. Index owner-scoped lookups, foreign keys, favorites, and commonly searched fields. Search can begin with indexed case-insensitive matching and PostgreSQL full-text/trigram indexes if enabled; evaluate actual query shape during implementation.

The relationship diagram is in [DATABASE_ERD.md](DATABASE_ERD.md).

### Security and privacy rules

- Enable RLS on all four tables; deny anonymous access and grant authenticated users access only where `owner_id = auth.uid()`.
- For inserts, require `owner_id = auth.uid()`; for updates, check both existing and resulting rows; for deletes and selects, check ownership.
- Composite foreign keys including `owner_id` prevent connecting one user's version/style to another user's records even if a client submits crafted IDs.
- Create/update policies and constraints must be applied to every user-owned table, including `version_styles`.
- The browser receives only the Supabase project URL and publishable/anon key. Never ship a service-role/secret key. Keep secret values out of Git and logs.
- Authenticated users own their data; account isolation must be verified with two separate accounts against the database policies, not inferred from UI filtering.

### Requirements and scope

Implement song CRUD and favorites; multiple versions per song; reusable keyboard styles; style attachment per version; song/style usage views; immediate search over song titles, alternate titles, transliteration, language, artist/composer, versions, styles, categories, keys, BPM, time signatures, locations, and notes; language/key/time-signature/BPM/favorite filters; title/tempo/recent sorting; JSON and CSV import/export; and backup/restore. Data must sync across devices through Supabase after sign-in.

Do not implement accompaniment variation sequences or Intro/Main/Fill/Ending checklists. Notes remain free text. Provide signup, sign-in, sign-out, and password recovery, plus loading, expired-session, and error states. Persist theme preference locally; application records remain in Supabase, not localStorage.

Design direction: editorial and restrained, charcoal/near-black and warm off-white themes with muted violet accents, fine borders, subtle shadows, careful responsive spacing, accessible controls, and modest motion. Make song names and style locations easy to scan. Include empty, loading, confirmation, and failure states. Avoid a generic admin dashboard, excess gradients, and oversized cards.

### Environment and deployment

Expected browser environment variables:

| Variable | Purpose | Secret? |
|---|---|---|
| `VITE_SUPABASE_URL` | Supabase project API URL | No |
| `VITE_SUPABASE_ANON_KEY` | Supabase publishable/anon key used with RLS | No |

`.env.example` contains placeholders only. A service-role key is not needed by the static frontend and must never be added as a `VITE_*` variable. Apply migrations using Supabase CLI or SQL Editor with an appropriately privileged operator. Configure Supabase Auth site URL and redirect URLs for local development and the production domain. Deploy the Vite build (`npm run build`, output `dist/`) to Render Static Site or another static host; configure SPA fallback/rewrite to `index.html` if client-side routes are used, and set the two browser variables in host settings. No server-side secret is required for the proposed architecture. Free-tier quotas and provider limits should be checked against current provider terms when deploying.

### Staged implementation and acceptance

1. **Inspect and plan (current):** repository assessment, proposed architecture, schema and ERD, environment/deployment requirements. Stop for review before major implementation decisions.
2. **Database and authentication:** create ordered Supabase migrations, constraints, indexes, timestamp maintenance, and complete RLS policies; configure client/auth flows and document project setup. Verify signup, login, recovery, session expiry, CRUD access, and isolation between two accounts.
3. **Interface and data workflows:** implement responsive design and core CRUD, search, filters, sorting, style usage, JSON/CSV transfer, backup/restore, and theme persistence incrementally. Keep the app runnable at each step and verify each feature before calling it complete.

Feature verification should cover auth, CRUD and relationship integrity, Unicode titles, search/filter/sort, import/export and restore, mobile and desktop layouts, and cross-account RLS isolation. Do not claim a feature is complete until it has been implemented and verified. Use GitHub for version control after repository initialization; never commit actual secrets.

## Decisions to confirm before Stage 2

- Review the proposed schema and folder structure in this document and the Mermaid diagram.
- Confirm any preferred allowed values for musical mode, style category/storage/location types, and time signature. If none are supplied, use flexible text fields with basic validation where appropriate.
- Confirm the Supabase project and deployment domain when available; credentials should be entered in local/host environment settings, not sent in chat or committed.
