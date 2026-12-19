# Yearlyy

Upload a year of your own data and get an evidence-backed review and a plan for the next year.

**Status: early build.** Creating and deleting projects is implemented in the API but untested on live Supabase. Other
features return `501 NOT_IMPLEMENTED`, and pages show placeholders. There is no login.
See [docs/evaluation-report.md](docs/evaluation-report.md) for what is verified and what is missing.

Stack: Next.js 15 (App Router), TypeScript, Tailwind CSS 3, Supabase PostgreSQL, Gemini, Recharts and Zod.

## Local setup

You need Node.js 22 or newer.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. Pages work with the environment variables left empty. API requests that
reach the database need the Supabase variables, and return a 500 error without them.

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
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase anon (or publishable) key |
| `SUPABASE_SERVICE_ROLE_KEY` | **No** | Supabase service-role (or secret) key |
| `GEMINI_API_KEY` | **No** | Key from Google AI Studio |
| `NEXT_PUBLIC_APP_URL` | Yes | Public URL of the app, such as `http://localhost:3000` |

Never add the `NEXT_PUBLIC_` prefix to the two private keys.

### Database

1. Create a free Supabase project.
2. Run `supabase/migrations/001_initial_schema.sql` in its SQL editor.
3. Optionally run `supabase/seed.sql` in a development project.

## Deploy to Vercel

1. Push the repository to GitHub and import it in Vercel. The Next.js defaults work.
2. Add the five environment variables. Set `NEXT_PUBLIC_APP_URL` to the deployed URL.
3. Deploy. Redeploy after changing any `NEXT_PUBLIC_` variable, because those are fixed at build time.

Limits that shape the design:

- Vercel Functions reject request bodies over 4.5 MB, so uploads are capped at 4 MB.
- Analysis runs inside one request, limited to 60 seconds by `maxDuration`. There are no background workers.

## Project access without login

- Creating a project returns a random owner token once. The browser keeps it in `localStorage`.
- The database stores only the token's SHA-256 hash.
- Private API requests send the token in the `x-owner-token` header.
- Anyone who clears their browser storage loses access to their projects.

`lib/ownership.ts` is the only module that decides who owns a project. To add Supabase Auth later,
add a user variant to its `Owner` type, add a `user_id` column, and add RLS policies. Route handlers
keep calling the same functions.

## Privacy

On the Gemini API free tier, Google may use submitted content to improve its products. Uploads can
include journals and expenses, so tell users this or use the paid tier before accepting real data.

## Structure

| Directory | Responsibility |
| --- | --- |
| `app/` | Pages, layouts and API route handlers |
| `components/` | UI primitives and feature components |
| `hooks/` | Client data loading and owner token storage |
| `lib/` | Ownership, AI, parsing, database clients, validation and shared types |
| `supabase/` | Database schema and sample data |
| `public/` | Static icons and illustrations |
