-- Run once in Supabase: SQL Editor → New query → paste → Run
-- Server writes with Secret / service_role key (bypasses RLS). Enable RLS so anon cannot access.

create table if not exists public.camera_trap_sightings (
  id uuid primary key default gen_random_uuid(),
  job_id text not null,
  photo_name text not null,
  sighting_date text,
  sighting_time text,
  species text not null,
  individual_count text not null default '0',
  behavior text not null,
  status text not null default 'Success',
  has_human boolean not null default false,
  injury_or_foreign_on_animal boolean not null default false,
  injury_or_foreign_notes text not null default '',
  needs_expert_review boolean not null default false,
  expert_review_reason text not null default '',
  has_foreign_object_scene boolean not null default false,
  foreign_object_notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists camera_trap_sightings_job_id_idx
  on public.camera_trap_sightings (job_id);

create index if not exists camera_trap_sightings_created_at_idx
  on public.camera_trap_sightings (created_at desc);

-- RLS on: browser/anon cannot access. Server uses Secret / service_role key (bypasses RLS).
alter table public.camera_trap_sightings enable row level security;

-- Preview-pane accuracy feedback (used on next analysis; later consolidated into rules).
create table if not exists public.analysis_feedback (
  id uuid primary key default gen_random_uuid(),
  photo_name text not null,
  ai_species text not null default '',
  correct_species text not null default '',
  comment text not null default '',
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create index if not exists analysis_feedback_created_at_idx
  on public.analysis_feedback (created_at desc);

create index if not exists analysis_feedback_status_idx
  on public.analysis_feedback (status);

alter table public.analysis_feedback enable row level security;

-- Canonical wildlife species dimension (same list as lib/species-dimension.ts).
create table if not exists public.species_dimension (
  id bigserial primary key,
  common_name text not null unique,
  sort_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.species_dimension (common_name, sort_order) values
  ('Spotted Deer', 10),
  ('Asian Elephant', 20),
  ('Gaur', 30),
  ('Sambar Deer', 40),
  ('Indian Muntjac', 50),
  ('Indian Hare', 60),
  ('Indian Crested Porcupine', 70),
  ('Indian Chevrotain', 80),
  ('Bonnet Macaque', 90),
  ('South-Eastern Langur', 100),
  ('Common Leopard', 110),
  ('Leopard Cat', 120),
  ('Wild Dog', 130),
  ('Tiger', 140),
  ('Indian Wild Pig', 150),
  ('Common Palm Civet', 160),
  ('Small Indian Civet', 170),
  ('Stripe-necked Mongoose', 180),
  ('Grey Mongoose', 190),
  ('Sloth Bear', 200)
on conflict (common_name) do update
  set sort_order = excluded.sort_order,
      active = true;

alter table public.species_dimension enable row level security;

-- Team Log Library (analysis run summaries; survive logout / shared across team login).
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

comment on table public.analysis_runs is
  'WildEye Log Library runs; RLS enabled — only service_role/secret key from the server may access.';
