# Yearlyy

Upload a year of your own data and get an evidence-backed review and a plan for the next year.

**Status: early build.** You can create a project, upload files, run the analysis and read evidence-backed
insights, and ask questions in Ask Yearlyy. The action plan and the shared review still return
`501 NOT_IMPLEMENTED`. There is no login. Insights and questions are tested with the real Gemini API and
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

Open http://localhost:3000. Creating a project needs the Supabase variables, and the analysis needs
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
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Supabase publishable key. Not used until login is added |
| `SUPABASE_SERVICE_ROLE_KEY` | **No** | Supabase service-role (or secret) key |
| `GEMINI_API_KEY` | **No** | Key from Google AI Studio |
| `GEMINI_MODEL` | **No** | Gemini model ID, such as `gemini-3.5-flash-lite` |
| `NEXT_PUBLIC_APP_URL` | Yes | Public URL of the app, such as `http://localhost:3000` |

Never add the `NEXT_PUBLIC_` prefix to the private values.

Two optional settings lower how much data one AI request may include: `AI_MAX_RECORDS` (at most 300)
and `AI_MAX_CONTEXT_CHARACTERS` (at most 60000).

### Try it with synthetic data

`demo/` holds four made-up files for 2026: a calendar, expenses, a journal and a project log. Create a
project for 2026 and upload each one with its matching type.

### Database

1. Create a free Supabase project.
2. Run every file in `supabase/migrations/` in its SQL editor, in number order.
3. Optionally run `supabase/seed.sql` in a development project.

## Deploy to Vercel

1. Push the repository to GitHub and import it in Vercel. The Next.js defaults work.
2. Add the six environment variables. Set `NEXT_PUBLIC_APP_URL` to the deployed URL.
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
