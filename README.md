# Task Nook

A cozy, compact personal task manager. Projects, domains, tasks and subtasks, with statuses, notes and "waiting on".
Built with React, TypeScript, Vite, Tailwind CSS and Supabase, installable as a PWA and hosted on GitHub Pages.

## Run locally

```bash
npm install
cp .env.example .env.local   # then fill in the two Supabase values
npm run dev
```

Both values are in Supabase under Project Settings, API:

- `VITE_SUPABASE_URL`: the project URL
- `VITE_SUPABASE_ANON_KEY`: the publishable (anon) key. It is meant for browsers, and Row Level Security protects the data.
  Never use the `service_role` key in this app.

Other scripts: `npm run build`, `npm run preview`, `npm run typecheck`.

## Database

The schema lives in `supabase/migrations/`. It creates `projects`, `domains`, `tasks` and `subtasks` with UUID keys,
cascading deletes and Row Level Security, so every user can only read and write their own rows.

Two rules are enforced in the database itself, so direct API calls cannot bypass them:

- A task cannot be set to Done while any of its subtasks is not Done.
- Adding or reopening an unfinished subtask reopens a completed parent, in the same transaction.

To apply the migration to another Supabase project, run the SQL file in the SQL editor (or use the Supabase CLI).

## Login (private, no registration)

The app only has a sign-in form. Nobody can register:

- The migration `20261209000100_invite_only.sql` adds an `allowed_emails` list and a database trigger that rejects any
  new account whose email is not on it. This holds even if someone calls the Supabase Auth API directly.
- To add yourself: Supabase dashboard, Authentication, Users, **Add user**, **Create new user**. Enter the allowed email and
  a password, and tick Auto Confirm User.
- To allow another person later, insert their email (lowercase) into `public.allowed_emails` in the SQL editor, then create
  their user the same way.
- Optional extra layer: Authentication, Sign In / Providers, turn off **Allow new users to sign up**. If you do that, the
  dashboard "Add user" button still works.

## Deploy to GitHub Pages

The workflow is in `.github/workflows/deploy.yml`.

1. In the repository, go to Settings, Secrets and variables, Actions, Variables, and add two **repository variables**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY` (the publishable key)
2. Go to Settings, Pages, and set **Source** to **GitHub Actions**.
3. Push to `main` (or run the workflow manually from the Actions tab). The site appears at
   `https://<your-user>.github.io/<repo-name>/`.
4. In Supabase, go to Authentication, URL Configuration, and set **Site URL** to that address, so password reset emails link back to the app.

No secrets are committed. The two variables are public values by design.

## Install as an app

Open the deployed site in Chrome or Edge and use the install icon in the address bar. It then opens in its own window.
The app shell works offline. Data needs a connection, so while offline the app shows a notice and does not accept edits.

## Notes

- Routing uses the URL hash (`#/p/<project>/d/<domain>`), which works on static hosting without redirects.
- App icons are rendered from `public/icon.svg` by `scripts/make-icons.mjs` on every build.
- Dark and light themes, "Show done" and the expanded or collapsed state are remembered in the browser.
