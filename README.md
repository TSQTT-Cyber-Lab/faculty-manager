# Faculty Management System

Next.js application for lecturer workloads, teaching schedules, research, academic advising, and workload reports at Victoria Pacific University.

## Stack

- **Frontend:** Next.js App Router, React, Tailwind CSS
- **Backend:** authenticated Next.js Route Handlers
- **Database and authentication:** Supabase PostgreSQL and Supabase Auth
- **Deployment:** Vercel or Docker with an external Supabase project

All data API requests require an authenticated account. PostgreSQL Row Level Security is enabled; roles are `admin`, `faculty`, and `advisor`.

## Supabase setup

1. Create a Supabase project.
2. Run [`supabase/migrations/20261209000000_initial_schema.sql`](./supabase/migrations/20261209000000_initial_schema.sql) in the Supabase SQL Editor.
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from the project's API settings.
4. Disable public sign-up in Supabase Authentication.

### Temporary admin account

The backend maps the configurable username `ADMIN_LOGIN_USERNAME` to the Supabase user email `ADMIN_LOGIN_EMAIL`. The requested temporary credentials are `admin` / `123456`; set the bootstrap password only in a private environment file or secret manager:

```env
ADMIN_LOGIN_USERNAME=admin
ADMIN_LOGIN_EMAIL=admin@example.com
```

Set `BOOTSTRAP_ADMIN_PASSWORD=123456` and `SUPABASE_SERVICE_ROLE_KEY` in a private environment for the one-time bootstrap. The script creates or updates the Supabase Auth user and assigns its `admin` profile. The service-role key is required only for this bootstrap; never expose it with a `NEXT_PUBLIC_` prefix. **Change `123456` before exposing the app to the internet.**

For local development, run the bootstrap script after applying the migration:

```powershell
node --env-file=.env.local scripts/bootstrap-admin.mjs
```

The script resets the account password to the configured value whenever it is run. Do not leave the bootstrap password or service-role key in the web app's runtime environment.

If bootstrapping manually instead, create the Auth user in Supabase and assign its role with:

```sql
insert into public.user_profiles (user_id, full_name, role, lecturer_id)
select id, 'Quản trị viên', 'admin', null
from auth.users
where email = 'admin@example.com'
on conflict (user_id) do update
set full_name = excluded.full_name,
    role = excluded.role,
    lecturer_id = excluded.lecturer_id;
```

For a lecturer or academic advisor, use `faculty` or `advisor` and link the account to a lecturer row.

## Local development

1. Copy `.env.example` to `.env.local` and add the Supabase URL and publishable key.
2. Start the development server:

   ```powershell
   npm install
   npm run dev
   ```

Without Supabase environment variables, the app displays a setup page. Users without a profile cannot access application data until an administrator assigns a role.

## Docker deployment

Docker runs the Next.js app; PostgreSQL and Auth remain in the configured Supabase project.

1. Apply the Supabase migration and copy `.env.production.example` to `.env.production`. Fill in the project URL, publishable key, and admin email.
2. For the temporary admin, copy `.env.bootstrap.example` to `.env.bootstrap` and set `SUPABASE_SERVICE_ROLE_KEY` and `BOOTSTRAP_ADMIN_PASSWORD=123456`.

   ```powershell
   Copy-Item .env.production.example .env.production
   Copy-Item .env.bootstrap.example .env.bootstrap
   ```

3. Run the one-time admin bootstrap from PowerShell:

   ```powershell
   docker compose --profile bootstrap --env-file .env.production run --rm bootstrap-admin
   ```

   This short-lived container creates/updates the admin; those secrets are not passed to the web container.
4. Remove `.env.bootstrap` after successful bootstrap, then build and start the web app:

   ```powershell
   docker compose --env-file .env.production up -d --build
   ```

5. The app binds to `127.0.0.1:3000`. Put a TLS-enabled reverse proxy such as Nginx or Traefik in front of it for public access. Configure the production Site URL and allowed redirect URLs in Supabase Authentication.

The bootstrap user can sign in as `admin` with the configured password. To rotate it through backend configuration, set a new `BOOTSTRAP_ADMIN_PASSWORD` in `.env.bootstrap` and rerun the bootstrap command. Both `.env.production` and `.env.bootstrap` are git-ignored and must never be committed.

## Deploy to Vercel

1. Push the project to a Git provider and import it into Vercel.
2. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to the Vercel project's Environment Variables for Preview and Production.
3. Deploy. Create the initial admin in Supabase Auth and assign its profile using the SQL above, or run the bootstrap script from a trusted environment with the server-only service-role key.
4. In Supabase Authentication URL Configuration, set the production Site URL and add the Vercel production URL to the allowed redirect URLs.

## Roles

- **admin:** manage schedules and research records, approve submissions, read lecturer/course data, and add class notes.
- **faculty:** view workload data and submit research for approval. Submitted research is marked `PENDING`.
- **advisor:** view assigned classes and supervision records, and add notes to assigned classes.

The database policies are the authorization boundary; hiding an action in the UI is not treated as access control.

## Initial data

The migration seeds a small starter dataset based on the original demo UI so the dashboard has data on first setup. Replace those sample lecturer, class, research, and supervision rows with approved institutional data before operational use. The initial schedules, courses, and research are associated with `HK1 (2026-2027)`.

## Validation

```powershell
npm run lint
npm run build
```
