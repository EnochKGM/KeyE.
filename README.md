# KeyE.

**Your songs. Your sound. Your library.**

KeyE. is a private library for songs and the Yamaha keyboard styles used to play them. It uses Supabase Auth and PostgreSQL for account-backed library data. The browser app is a React + TypeScript + Vite SPA.

## Requirements

- Node.js 22.12+ (or 20.19+) and npm. Node 24 LTS/current is also supported by Vite.
- A Supabase project is only required when connecting the application to cloud data. The app shell runs without credentials.
- Docker is optional if using Supabase local development.

## Install and run

```sh
npm ci
npm run dev
```

In PowerShell, create the ignored local environment file with `Copy-Item .env.example .env.local`, then add your project URL and publishable/anon key there before signing in. Vite prints the local URL (usually `http://localhost:5173`). The app will show a setup message when these values are missing; it does not provide mock sign-in or local database persistence.

Available checks and scripts:

```sh
npm run lint
npm run build
npm run preview
npm test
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

4. This project includes the Supabase CLI as a development dependency and a `supabase/config.toml`. Sign in and link from the repository root:

   ```sh
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   ```

   The `KeyE-Staging` project (`bbelpejncildtxfxuocf`) has both migrations applied and verified: `20261017000100_create_library_schema.sql` and `20261122000100_revoke_excess_library_table_privileges.sql`. The initial migration is tracked; the corrective migration is included in the currently staged release candidate. Production migration status has not been verified. Before applying migrations, confirm the linked project is the intended target, run `npx supabase migration list --linked`, and review `npx supabase db push --dry-run --linked` to confirm the pending migration list. `npx supabase db push --linked` applies **all pending migrations** to the linked target. Do not run it against production without separate target verification and approval. For a new empty development project, use a separate project and explicitly review the migration before applying it.

5. In **Authentication → URL Configuration**, set the Site URL for local work to `http://localhost:5173` and add it to the allowed redirect URLs. Add the production site URL and any exact auth callback paths there when deployment is configured. Use HTTPS for production. Email confirmation, SMTP, and password-recovery email behavior are configured under Authentication; hosted defaults and limits depend on the project plan. These are setup instructions; production Auth redirect settings have not been verified.

The browser client reads only the project URL and publishable/anon key. Supabase Auth restores sessions using the SDK's session persistence. The app includes sign-up, password sign-in, password reset email, password update from a recovery link, and sign-out. Configure email confirmation and the allowed redirect URLs for `http://localhost:5173` under **Authentication → URL Configuration**. Password reset emails return to the app origin. Never expose a service-role/secret key in any `VITE_*` variable.

## Library features

- Create, edit, favourite, search, filter, sort, and delete songs.
- Create and manage multiple arrangements for each song with key, mode, BPM, time signature, and notes.
- Maintain reusable keyboard styles with bank/slot/folder/location details, then attach and detach them from arrangements.
- Search and reverse-lookup styles across song titles, transliterations, alternate titles, arrangement metadata, style names, locations, and notes.
- Preserve Unicode song titles (Tamil, Kannada, Telugu, English, and other text) without transliteration requirements.
- Switch between dark and light themes; only the theme preference is stored in browser local storage. Library records remain in Supabase.

## Local verification

```sh
npm run build
npm run lint
npm test
```

The local unit/component tests cover Unicode search, filters/sorting, owner-scoped query construction, auth form flows, and safe user-facing errors. They use a test client and do not authenticate against a live Supabase project. Live sign-up/sign-in, CRUD, and two-account RLS isolation require a configured project and dedicated normal-user test accounts; an administrator SQL Editor session is not an RLS isolation test.

## Database and ownership model

The initial migration, `20261017000100_create_library_schema.sql`, creates `songs`, `song_versions`, `keyboard_styles`, and `version_styles`. Every row has an `owner_id` referencing `auth.users`. Row Level Security is enabled on all four tables. Authenticated CRUD policies compare ownership to `auth.uid()`; anonymous table privileges are revoked. Composite foreign keys include `owner_id`, preventing a version from pointing to another user's song or a style assignment from joining records across accounts. Deleting a song cascades through its versions and attached join rows; deleting a reusable style cascades to its `version_styles` references. Deleting a user cascades their owned data.

The follow-up migration, `20261122000100_revoke_excess_library_table_privileges.sql`, removes unnecessary `MAINTAIN`, `TRUNCATE`, `TRIGGER`, and `REFERENCES` privileges from the four library tables and from `postgres`'s `public`-schema defaults for future tables created by `postgres`. It preserves authenticated `SELECT`, `INSERT`, `UPDATE`, and `DELETE`. Both migrations are applied and verified on KeyE-Staging; production migration status has not been verified.

The migration adds these implementation constraints to make structured values predictable: keys use the conventional enharmonic note spellings listed in SQL; BPM and per-use BPM overrides are 20–300; time signatures have positive numerator/denominator up to 32; bank and slot numbers are optional positive integers up to 9999; and text location/category fields remain flexible. This follows the ERD's text fields while choosing concrete validation ranges for database integrity. Sort orders are integers and need not be contiguous. Duplicate style attachment to one version is rejected.

## Verify account isolation

The following checks have been reported as manually performed against KeyE-Staging: sign-up and email confirmation; sign-in and sign-out; password recovery and update; session restoration; song, arrangement, keyboard-style, and style-association CRUD; search; two-account isolation through the application UI; simulated authenticated RLS reads; and anonymous access denial. Stage 3.8.3 also verified the staging privilege state after the second migration. These observations are not automated live-database tests.

For additional staging verification, use two separate authenticated test accounts and private browser profiles:

1. Create two separate authenticated test accounts and sign each into a separate private browser profile.
2. As account A, create a song, a version, a keyboard style, and a style assignment. Confirm account A can read, update, and delete its own rows.
3. As account B, query each table. Account A's rows should not appear. Attempt an update/delete using account A's UUIDs and confirm no rows are returned or changed.
4. Attempt to create a version owned by B pointing to A's song, and a B-owned `version_styles` row pointing to A's version or style. The composite foreign keys must reject those writes even if IDs are known.
5. Repeat with anonymous access and confirm table access is denied.

Run these checks through signed-in clients using the publishable key so the requests execute under the intended RLS role. A SQL Editor session running as an administrator does not verify client RLS. Record the project and test results without publishing test credentials or personal data.

The reported UI isolation tests do not exercise every crafted cross-owner write. Before production, test that cross-owner child inserts and updates are rejected through signed-in clients, and verify the intended production target, migration history, and Auth configuration separately. Production has not been inspected or modified as part of this work.

## Deployment later

Vercel is the selected hosting target for the intended static frontend deployment. No Vercel project or deployment has been created or verified. The Vite build outputs to `dist/`; use the repository root, `npm run build`, and `dist` in the Vercel project settings. Choose an available `.vercel.app` project domain. Supply `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` through the appropriate Vercel environment settings at build time; Vite embeds these values in the browser bundle. Use staging values for Preview only after confirming the Preview setup, and use production values only after independently verifying the production Supabase project. The app currently has no client-side router, so it does not need a rewrite; if client-side routes are added later, configure a fallback to `/index.html`. Add the deployed HTTPS origin to Supabase Auth's Site URL/redirect allow-list. Never configure a service-role key in Vercel or any frontend build variable. Production hosting, environment variables, and Auth redirect settings have not been verified.

## Project documents

- [Project specification](PROJECT_SPEC.md)
- [Database ER diagram](DATABASE_ERD.md)
