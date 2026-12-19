-- Responsibility: makes yearlyy 18+ only. No account can be created, and no user data reached,
-- without a confirmation of age. Never stores a date of birth. Safe to run more than once.

create table if not exists public.age_confirmations (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- Only "yes" can be stored. Someone under 18 leaves no record.
  age_confirmed boolean not null check (age_confirmed),
  age_confirmed_at timestamptz not null default now(),
  -- Match PRIVACY_NOTICE_VERSION and TERMS_VERSION in lib/constants.ts.
  privacy_notice_version text not null check (char_length(privacy_notice_version) between 1 and 20),
  terms_version text not null check (char_length(terms_version) between 1 and 20)
);

alter table public.age_confirmations enable row level security;

drop policy if exists "Users read their own age confirmation" on public.age_confirmations;
create policy "Users read their own age confirmation" on public.age_confirmations
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "Users add their own age confirmation" on public.age_confirmations;
create policy "Users add their own age confirmation" on public.age_confirmations
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "Users update their own age confirmation" on public.age_confirmations;
create policy "Users update their own age confirmation" on public.age_confirmations
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.age_confirmations from anon, authenticated;
grant select, insert, update on public.age_confirmations to authenticated;
grant select, insert, update, delete on public.age_confirmations to service_role;

-- The time always comes from the database, whatever the request says.
create or replace function public.stamp_age_confirmation() returns trigger
  language plpgsql set search_path = '' as $$
begin
  new.age_confirmed_at := now();
  return new;
end $$;
drop trigger if exists stamp_age_confirmation on public.age_confirmations;
create trigger stamp_age_confirmation before insert or update on public.age_confirmations
  for each row execute function public.stamp_age_confirmation();

-- Browsers sign up with Supabase directly, so this is the server-side check. Raising an error
-- cancels the new account. It also applies to users added in the Supabase dashboard.
create or replace function public.require_age_confirmation() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  if (new.raw_user_meta_data -> 'age_confirmed') is distinct from 'true'::jsonb then
    raise exception 'AGE_NOT_CONFIRMED';
  end if;
  insert into public.age_confirmations (user_id, age_confirmed, privacy_notice_version, terms_version)
  values (
    new.id, true,
    new.raw_user_meta_data ->> 'privacy_notice_version',
    new.raw_user_meta_data ->> 'terms_version'
  );
  return new;
end $$;
revoke all on function public.require_age_confirmation() from public, anon, authenticated;
drop trigger if exists require_age_confirmation on auth.users;
create trigger require_age_confirmation after insert on auth.users
  for each row execute function public.require_age_confirmation();

-- Accounts made before this migration have no confirmation. "Restrictive" adds this rule to the
-- ownership rules in 004_auth.sql, so both must hold before any of these rows can be reached.
do $$
declare
  private_table text;
begin
  foreach private_table in array array[
    'projects', 'data_sources', 'normalized_records', 'insights', 'insight_evidence',
    'chat_messages', 'action_plans', 'shared_reviews', 'consent_records', 'career_reviews'
  ] loop
    execute format('drop policy if exists "Users must have confirmed their age" on public.%I', private_table);
    execute format(
      'create policy "Users must have confirmed their age" on public.%I
         as restrictive for all to authenticated
         using ((select exists (select 1 from public.age_confirmations where user_id = auth.uid())))',
      private_table
    );
  end loop;
end $$;

-- Makes the Supabase API notice the changes immediately.
notify pgrst, 'reload schema';
