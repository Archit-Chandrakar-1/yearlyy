-- Responsibility: ties every project to a Supabase Auth user and lets users reach only their own
-- rows. Safe to run more than once.

alter table public.projects
  add column if not exists user_id uuid references auth.users (id) on delete cascade;
create index if not exists projects_user_idx on public.projects (user_id, created_at desc);

-- Projects made before login existed keep their data but have no user, so nobody can open them.
-- To keep one, set its user_id (see README.md). New projects no longer have an owner token.
alter table public.projects alter column owner_token_hash drop not null;

-- The app now queries as the logged-in user, so row level security applies to every request.
drop policy if exists "Users manage their own projects" on public.projects;
create policy "Users manage their own projects" on public.projects
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

do $$
declare
  child text;
begin
  foreach child in array array[
    'data_sources', 'normalized_records', 'insights', 'insight_evidence', 'chat_messages',
    'action_plans', 'shared_reviews', 'consent_records', 'career_reviews'
  ] loop
    execute format('alter table public.%I enable row level security', child);
    execute format('drop policy if exists "Users manage rows of their own projects" on public.%I', child);
    execute format(
      'create policy "Users manage rows of their own projects" on public.%I
         for all to authenticated
         using (project_id in (select id from public.projects where user_id = (select auth.uid())))
         with check (project_id in (select id from public.projects where user_id = (select auth.uid())))',
      child
    );
  end loop;
end $$;
alter table public.projects enable row level security;

-- Only what the app does. Deleting a project still removes everything in it, because cascades do
-- not need these permissions. Visitors who are not logged in (anon) have no access at all.
grant select, insert, update, delete on public.projects, public.career_reviews to authenticated;
grant select, insert, delete on public.data_sources, public.insights to authenticated;
grant select, insert, update on public.action_plans to authenticated;
grant select, insert on
  public.normalized_records, public.insight_evidence, public.chat_messages,
  public.shared_reviews, public.consent_records
to authenticated;

-- Makes the Supabase API notice the changes immediately.
notify pgrst, 'reload schema';
