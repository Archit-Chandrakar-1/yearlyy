# Yearlyy

Upload a year of your own data and get an evidence-backed review and a plan for the next year.

**Status: early build.** You can create a project, upload files, read evidence-backed
insights, ask questions in Ask Yearlyy, make and edit a plan for next year, and turn a career CSV into a
career review you can ask questions about, with a 7, 30 and 90-day action plan on the dashboard. The shared review still
returns `501 NOT_IMPLEMENTED`. Users log in with an email and password. The AI features are tested with the real Gemini API and
synthetic data, on a local copy of the database schema.
See [docs/evaluation-report.md](docs/evaluation-report.md) for what is verified and what is missing.

Stack: Next.js 15 (App Router), TypeScript, Tailwind CSS 3, Supabase PostgreSQL, Gemini, Recharts and Zod.

## Local setup

You need Node.js 22 or newer.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. Logging in needs the Supabase variables, and the analysis needs
the Gemini key and model. Without them the app shows a "not set up on this server yet" message.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run typecheck` | Check types |
| `npm run lint` | Check code style and common mistakes |
| `npm test` | Run the safety and validation tests |
| `npm run build` | Build for production |
| `npm start` | Serve the production build |

### Environment variables

| Variable | Exposed to browser | Value |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Supabase publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | **No** | Supabase service-role (or secret) key. Not used until shared reviews are built |
| `GEMINI_API_KEY` | **No** | Key from Google AI Studio |
| `GEMINI_MODEL` | **No** | Gemini model ID, such as `gemini-3.5-flash-lite` |
| `NEXT_PUBLIC_APP_URL` | Yes | Public URL of the app, such as `http://localhost:3000` |
| `PRIVACY_CONTACT_EMAIL` | Shown on public pages | Address for privacy requests and complaints. Set it before launch: until then the legal pages say it is missing |

Never add the `NEXT_PUBLIC_` prefix to the private values.

Two optional settings lower how much data one AI request may include: `AI_MAX_RECORDS` (at most 300)
and `AI_MAX_CONTEXT_CHARACTERS` (at most 60000).

### Try it with synthetic data

`demo/` holds made-up files for 2026. Create a project for 2026, then upload the calendar, expenses, journal
and project log on **Upload Data** with their matching types. `career.csv` goes on **Career Review**.

### Database

1. Create a free Supabase project.
2. Run every file in `supabase/migrations/` in its SQL editor, in number order.
3. Set up login as described in [Set up Supabase Auth](#set-up-supabase-auth).
4. Optionally sign up, then run `supabase/seed.sql` in a development project.

## Deploy to Vercel

1. Push the repository to GitHub and import it in Vercel. The Next.js defaults work.
2. Add the environment variables. Set `NEXT_PUBLIC_APP_URL` to the deployed URL.
3. Deploy. Redeploy after changing any `NEXT_PUBLIC_` variable, because those are fixed at build time.

Limits that shape the design:

- Vercel Functions reject request bodies over 4.5 MB, so uploads are capped at 4 MB.
- Analysis runs inside one request, limited to 60 seconds by `maxDuration`. There are no background workers.

## Accounts and project access

- Users sign up and log in with an email and password through Supabase Auth. The session is kept in cookies.
- `middleware.ts` refreshes the session, sends visitors from `/dashboard` and `/project/*` to `/login`, and answers
  `401` on `/api/*`.
- `lib/ownership.ts` is the only module that decides who owns a project. Every private route calls it.
- Queries run as the logged-in user, so row level security limits them to `auth.uid()` in the database too.
- There is no password reset, social login or profile page yet.

### 18+ only

yearlyy is only for people aged 18 or older. It relies on what the user says and never asks for a date of birth. It is
not a parental-consent system and not a claim of full DPDP compliance.

- Signup needs the age checkbox. A trigger on `auth.users` refuses accounts without it, however they are created, so
  users cannot be added from the Supabase dashboard.
- Accounts that have not confirmed are sent to `/confirm-age`. Until then every private API route answers `403`, and row
  level security hides all project data.
- `age_confirmations` stores the confirmation, its time, and the privacy notice and terms versions. Change
  `PRIVACY_NOTICE_VERSION` and `TERMS_VERSION` in `lib/constants.ts` when those pages change.

### Set up Supabase Auth

1. Run `supabase/migrations/004_auth.sql`, then `005_age_confirmation.sql`.
2. In **Authentication > Sign In / Providers**, keep the Email provider and **Confirm email** on, and set the
   minimum password length to 8.
3. In **Authentication > URL Configuration**, set **Site URL** to the deployed URL and add
   `http://localhost:3000/auth/callback` and `https://<your-domain>/auth/callback` to **Redirect URLs**.
4. In **Authentication > Emails**, set up custom SMTP before launch. The built-in sender is only for testing.

Projects made before accounts existed have no user, so nobody can open them. To keep one, sign up, then run this in the
SQL editor:

```sql
update public.projects
set user_id = (select id from auth.users where email = 'you@example.com')
where id = '<project id>' and user_id is null;
```

## Cookies

Only necessary cookies are used: the Supabase session cookies and `yearlyy_cookie_consent`, which remembers the choice made
in the cookie banner. Before adding analytics, check `readCookieConsent()?.analytics` in `lib/cookie-consent.ts`, list the
cookies in `app/cookies/page.tsx` and change `COOKIE_POLICY_VERSION`.

## Privacy

On the Gemini API free tier, Google may use submitted content to improve its products. Uploads can
include journals and expenses, so tell users this or use the paid tier before accepting real data.

## Structure

| Directory | Responsibility |
| --- | --- |
| `app/` | Pages, layouts and API route handlers |
| `components/` | UI primitives and feature components |
| `hooks/` | Client data loading |
| `lib/` | Ownership, AI, parsing, database clients, validation and shared types |
| `supabase/` | Database schema and sample data |
| `public/` | Static icons and illustrations |
