-- Responsibility: initial Yearlyy schema.
-- Enum-like CHECK lists must stay in step with lib/constants.ts.

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  year integer not null check (year between 1970 and 2100),
  focus text not null check (focus in ('personal', 'professional', 'both')),
  goals text,
  status text not null default 'draft'
    check (status in ('draft', 'analysing', 'complete', 'failed')),
  -- SHA-256 hex digest of the anonymous owner token. The token itself is never stored.
  -- With Supabase Auth: add user_id uuid references auth.users (id), then make this nullable.
  owner_token_hash text not null check (owner_token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.data_sources (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  kind text not null check (kind in ('calendar', 'journal', 'expenses', 'project_log', 'other')),
  format text not null check (format in ('csv', 'json', 'txt')),
  file_name text not null,
  record_count integer not null default 0 check (record_count >= 0),
  created_at timestamptz not null default now(),
  unique (id, project_id)
);

create table public.normalized_records (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  data_source_id uuid not null,
  source_row integer not null check (source_row > 0),
  occurred_on date,
  title text not null,
  description text,
  category text,
  amount numeric(14, 2),
  currency text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (id, project_id),
  foreign key (data_source_id, project_id)
    references public.data_sources (id, project_id) on delete cascade
);

create table public.insights (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  type text not null
    check (type in ('achievement', 'pattern', 'challenge', 'turning_point', 'blind_spot')),
  title text not null,
  summary text not null,
  confidence real not null check (confidence between 0 and 1),
  created_at timestamptz not null default now(),
  unique (id, project_id)
);

-- The composite keys make it impossible for an insight to cite another project's record.
create table public.insight_evidence (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  insight_id uuid not null,
  record_id uuid not null,
  quote text not null,
  reason text not null,
  foreign key (insight_id, project_id)
    references public.insights (id, project_id) on delete cascade,
  foreign key (record_id, project_id)
    references public.normalized_records (id, project_id) on delete cascade
);

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  -- EvidenceReference[]
  evidence jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table public.action_plans (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null unique references public.projects (id) on delete cascade,
  target_year integer not null,
  summary text not null,
  -- ActionItem[]
  items jsonb not null,
  created_at timestamptz not null default now()
);

-- One row per project, created unpublished. share_id is separate from the project ID so a
-- public link never reveals it.
create table public.shared_reviews (
  share_id uuid primary key default gen_random_uuid(),
  project_id uuid not null unique references public.projects (id) on delete cascade,
  title text,
  -- ReviewSlide[]
  slides jsonb not null default '[]'::jsonb,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create index data_sources_project_idx on public.data_sources (project_id);
create index normalized_records_project_date_idx
  on public.normalized_records (project_id, occurred_on);
create index normalized_records_source_idx on public.normalized_records (data_source_id);
create index insights_project_idx on public.insights (project_id);
create index insight_evidence_insight_idx on public.insight_evidence (insight_id);
create index insight_evidence_record_idx on public.insight_evidence (record_id);
create index chat_messages_project_idx on public.chat_messages (project_id, created_at);

-- Only the service role, used by route handlers after the ownership check, can touch these
-- tables. RLS is on with no policies; add user_id policies when Supabase Auth is added.
alter table public.projects enable row level security;
alter table public.data_sources enable row level security;
alter table public.normalized_records enable row level security;
alter table public.insights enable row level security;
alter table public.insight_evidence enable row level security;
alter table public.chat_messages enable row level security;
alter table public.action_plans enable row level security;
alter table public.shared_reviews enable row level security;

revoke all on
  public.projects, public.data_sources, public.normalized_records, public.insights,
  public.insight_evidence, public.chat_messages, public.action_plans, public.shared_reviews
from anon, authenticated;

grant select, insert, update, delete on
  public.projects, public.data_sources, public.normalized_records, public.insights,
  public.insight_evidence, public.chat_messages, public.action_plans, public.shared_reviews
to service_role;
