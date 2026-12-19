-- Responsibility: storage for the Career Year-in-Review. Safe to run more than once.

-- Career datasets have their own columns and checks, so they get their own kind.
alter table public.data_sources drop constraint if exists data_sources_kind_check;
alter table public.data_sources add constraint data_sources_kind_check check (
  kind in ('calendar', 'journal', 'expenses', 'project_log', 'career', 'other')
);

-- One review per project. Replacing the dataset deletes its review, so results can never
-- describe data that is no longer there.
create table if not exists public.career_reviews (
  project_id uuid primary key references public.projects (id) on delete cascade,
  data_source_id uuid not null,
  status text not null check (status in ('analysing', 'complete', 'failed')),
  -- The validated review (see reviewSchema in lib/career.ts). Never prompts or raw AI replies.
  content jsonb,
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (data_source_id, project_id)
    references public.data_sources (id, project_id) on delete cascade
);

create index if not exists career_reviews_source_idx on public.career_reviews (data_source_id);

-- Same rule as every other table: only the server, after its ownership check, has access.
alter table public.career_reviews enable row level security;
revoke all on public.career_reviews from anon, authenticated;
grant select, insert, update, delete on public.career_reviews to service_role;

-- Makes the Supabase API notice the changes immediately.
notify pgrst, 'reload schema';
