-- Responsibility: indexes for the app's most common lookups, and a small summary of how much of the
-- year a project's data covers. Safe to run more than once.

-- Insights load their evidence by project, which had no index to use.
create index if not exists insight_evidence_project_idx on public.insight_evidence (project_id);

-- Sources are listed by project in the order they were added. This also covers project_id alone.
create index if not exists data_sources_project_created_idx
  on public.data_sources (project_id, created_at);
drop index if exists public.data_sources_project_idx;

-- Counted here so the app never has to load every entry to work it out. It runs with the caller's
-- own permissions, so row level security still applies. Career datasets have their own review.
create or replace function public.project_coverage(target_project uuid)
returns table (month text, entries bigint)
language sql stable security invoker set search_path = '' as $$
  select to_char(record.occurred_on, 'YYYY-MM'), count(*)
  from public.normalized_records record
  join public.data_sources source on source.id = record.data_source_id
  where record.project_id = target_project and source.kind <> 'career'
  group by 1
$$;
revoke all on function public.project_coverage(uuid) from public, anon;
grant execute on function public.project_coverage(uuid) to authenticated;

-- Makes the Supabase API notice the changes immediately.
notify pgrst, 'reload schema';
