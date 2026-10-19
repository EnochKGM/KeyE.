# KeyE.

**Your songs. Your sound. Your library.**

KeyE. is a private library for songs and the Yamaha keyboard styles used to play them. This repository currently contains the minimal React app shell and the initial Supabase database foundation. Authentication and song-management screens are not implemented yet.

## Requirements

- Node.js 22.12+ (or 20.19+) and npm. Node 24 LTS/current is also supported by Vite.
- A Supabase project is only required when connecting the application to cloud data. The app shell runs without credentials.
- Docker is optional if using Supabase local development.

## Install and run

```sh
npm install
npm run dev
```

The development server prints its local URL. The initial shell does not connect to Supabase, authenticate users, or store records locally.

Available checks and scripts:

```sh
npm run lint
npm run build
npm run preview
```

## Supabase project setup

1. Create a project in the [Supabase dashboard](https://supabase.com/dashboard). Choose a strong database password and keep it in a password manager.
2. In the project's **Connect** dialog or **Project Settings → API**, copy the project URL and the publishable key (legacy projects may label it `anon` / `public`). The frontend key is safe to expose only because tables are protected by RLS. Never use a `service_role` or secret key in the browser.
3. Copy `.env.example` to `.env.local` and fill in the values:

   ```dotenv
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-publishable-key
   ```

   Vite exposes variables prefixed with `VITE_` in browser bundles, so only the project URL and publishable key belong here. `.env.local` and other `.env.*` files are ignored by Git; `.env.example` is a placeholder template. Restart Vite after changing environment files.

4. Install or invoke the Supabase CLI. This repo includes `supabase/config.toml`. Link and apply the checked-in migration to a hosted project:

   ```sh
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```

   `db push` applies versioned files from `supabase/migrations/`. Review the target project before applying. Alternatively, paste the migration SQL into the Supabase SQL Editor as a privileged project operator; if doing so, keep the migration file and migration history in sync.

5. In **Authentication → URL Configuration**, set the Site URL for local work to `http://localhost:5173` and add it to the allowed redirect URLs. Add the production site URL and any exact auth callback paths there when deployment is configured. Use HTTPS for production. Email confirmation, SMTP, and password-recovery email behavior are configured under Authentication; hosted defaults and limits depend on the project plan.

No credentials are needed for `npm install`, `npm run dev`, linting, or building this initial shell. The Supabase client and auth flow will be connected in a later implementation stage.

## Database and ownership model

The initial migration creates `songs`, `song_versions`, `keyboard_styles`, and `version_styles`. Every row has an `owner_id` referencing `auth.users`. Row Level Security is enabled on all four tables. Authenticated CRUD policies compare ownership to `auth.uid()`; anonymous table privileges are revoked. Composite foreign keys include `owner_id`, preventing a version from pointing to another user's song or a style assignment from joining records across accounts. Deleting a song cascades through its versions and attached join rows; deleting a reusable style removes its `version_styles` references. Deleting a user cascades their owned data.

The migration adds these implementation constraints to make structured values predictable: keys use the conventional enharmonic note spellings listed in SQL; BPM and per-use BPM overrides are 20–300; time signatures have positive numerator/denominator up to 32; bank and slot numbers are optional positive integers up to 9999; and text location/category fields remain flexible. This follows the ERD's text fields while choosing concrete validation ranges for database integrity. Sort orders are integers and need not be contiguous. Duplicate style attachment to one version is rejected.

## Verify account isolation

After applying the migration and implementing auth/API access:

1. Create two separate authenticated test accounts and sign each into a separate private browser profile.
2. As account A, create a song, a version, a keyboard style, and a style assignment. Confirm account A can read, update, and delete its own rows.
3. As account B, query each table. Account A's rows should not appear. Attempt an update/delete using account A's UUIDs and confirm no rows are returned or changed.
4. Attempt to create a version owned by B pointing to A's song, and a B-owned `version_styles` row pointing to A's version or style. The composite foreign keys must reject those writes even if IDs are known.
5. Repeat with anonymous access and confirm table access is denied.

Run these checks through signed-in clients using the publishable key so the requests execute under the intended RLS role. A SQL Editor session running as an administrator does not verify client RLS. Record the project and test results without publishing test credentials or personal data.

The migration has not yet been executed against a live Supabase project in this workspace. The policies are versioned and should be verified with the two-account procedure before treating live account isolation as tested.

## Deployment later

The Vite production build outputs to `dist/`. A static host such as Render Static Site can build with `npm ci` and `npm run build`, then publish `dist/`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the host's environment settings. If client-side routing is added, configure a rewrite to `/index.html`. Add the deployed HTTPS origin to Supabase Auth's Site URL/redirect allow-list. Never configure a service-role key in static-host build variables. Check the current hosting and Supabase plan limits when choosing production settings.

## Project documents

- [Project specification](PROJECT_SPEC.md)
- [Database ER diagram](DATABASE_ERD.md)
