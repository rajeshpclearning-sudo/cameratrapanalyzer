-- Team Log Library: analysis run summaries (survive logout; shared across Forest First login).
-- WildEye server uses Secret / service_role key (bypasses RLS).

create table if not exists public.analysis_runs (
  id text primary key,
  completed_at timestamptz not null,
  download_filename text not null default 'CTA.csv',
  total integer not null default 0,
  done integer not null default 0,
  errors integer not null default 0,
  skipped integer not null default 0,
  llm_calls integer not null default 0,
  burst_copied integer not null default 0,
  burst_inferred integer not null default 0,
  outcome text not null default 'completed',
  csv_content text,
  has_csv boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists analysis_runs_completed_at_idx
  on public.analysis_runs (completed_at desc);

alter table public.analysis_runs enable row level security;

drop policy if exists "anon_all_analysis_runs" on public.analysis_runs;

comment on table public.analysis_runs is
  'WildEye Log Library runs; RLS enabled — only service_role/secret key from the server may access.';
