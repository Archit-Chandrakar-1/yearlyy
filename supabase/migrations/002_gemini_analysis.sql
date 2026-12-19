-- Responsibility: storage for the structured Gemini analysis and the consent given for it.
-- Safe to run more than once.

-- Proof of what a user agreed to before their data was sent to the AI provider.
create table if not exists public.consent_records (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  purpose text not null,
  -- Matches CONSENT_VERSION in lib/constants.ts, which changes whenever the notice changes.
  version text not null,
  granted_at timestamptz not null default now()
);

create index if not exists consent_records_project_idx on public.consent_records (project_id);

alter table public.consent_records enable row level security;
revoke all on public.consent_records from anon, authenticated;
grant select, insert, update, delete on public.consent_records to service_role;

-- `summary` holds what the records show. `interpretation` holds what the AI makes of it.
alter table public.insights add column if not exists interpretation text;

-- Adds the year summary and recommendations. Difficult periods are stored as 'challenge'.
alter table public.insights drop constraint if exists insights_type_check;
alter table public.insights add constraint insights_type_check check (
  type in (
    'year_summary', 'achievement', 'pattern', 'challenge', 'turning_point', 'blind_spot',
    'recommendation'
  )
);

-- Makes the Supabase API notice the changes immediately.
notify pgrst, 'reload schema';
