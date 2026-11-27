-- Lock down tables: browser/anon keys must not read or write.
-- WildEye continues to use the server Secret / service_role key (bypasses RLS).

alter table public.camera_trap_sightings enable row level security;
alter table public.analysis_feedback enable row level security;
alter table public.species_dimension enable row level security;
alter table public.analysis_runs enable row level security;

-- Drop any prior open policies if present (safe no-ops when missing).
drop policy if exists "anon_all_camera_trap_sightings" on public.camera_trap_sightings;
drop policy if exists "anon_all_analysis_feedback" on public.analysis_feedback;
drop policy if exists "anon_all_species_dimension" on public.species_dimension;
drop policy if exists "public_read_species_dimension" on public.species_dimension;
drop policy if exists "anon_all_analysis_runs" on public.analysis_runs;

-- Explicit deny-by-default: no policies for anon / authenticated.
-- Service role (server) bypasses RLS and keeps full access.
-- Optional: allow authenticated dashboard users nothing from the app client
-- (there is no browser Supabase client in WildEye today).

comment on table public.camera_trap_sightings is
  'RLS enabled; only service_role/secret key from WildEye server may access.';

comment on table public.analysis_feedback is
  'RLS enabled; only service_role/secret key from WildEye server may access.';

comment on table public.species_dimension is
  'RLS enabled; only service_role/secret key from WildEye server may access.';

comment on table public.analysis_runs is
  'RLS enabled; only service_role/secret key from WildEye server may access.';
