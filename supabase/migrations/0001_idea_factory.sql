-- Slop Factory HQ, District 1: idea factory tables.
-- Paste this whole file into Supabase > SQL Editor and press Run. Safe to run twice.
--
-- Row Level Security is ON for every table with no public policies, so only the
-- service role key (kept in .env, server-side) can read or write. The Tower page
-- will get its own narrow access in checkpoint 10.

-- Checkpoint 2: a scratch table the connection check writes to and cleans up.
create table if not exists connection_checks (
  id          bigint generated always as identity primary key,
  note        text not null,
  created_at  timestamptz not null default now()
);

-- One row per game per collector run.
create table if not exists game_snapshots (
  id             bigint generated always as identity primary key,
  run_id         uuid not null,
  captured_at    timestamptz not null default now(),
  universe_id    bigint not null,
  root_place_id  bigint,
  name           text not null,
  description    text,
  creator_name   text,
  genre          text,
  playing        integer not null default 0 check (playing >= 0),
  visits         bigint check (visits >= 0),
  favorites      bigint check (favorites >= 0),
  up_votes       bigint check (up_votes >= 0),
  down_votes     bigint check (down_votes >= 0),
  game_created   timestamptz,
  game_updated   timestamptz,
  sorts          text[] not null default '{}',   -- which Roblox charts it appeared on
  best_rank      integer,                        -- best position across those charts
  unique (run_id, universe_id)
);
create index if not exists game_snapshots_universe_time on game_snapshots (universe_id, captured_at desc);
create index if not exists game_snapshots_time on game_snapshots (captured_at desc);

-- The short daily note written by the daily scan (checkpoint 6).
create table if not exists daily_notes (
  id           bigint generated always as identity primary key,
  note_date    date not null unique,
  summary      text not null,
  top_games    jsonb not null default '[]',   -- top games overall, any genre
  rising_games jsonb not null default '[]',   -- each with its evidence
  mechanics    jsonb not null default '[]',
  sources      jsonb not null default '{}',   -- e.g. {"roblox": true, "tiktok": false}
  created_at   timestamptz not null default now()
);

-- How often each core mechanic shows up, per day.
create table if not exists trending_mechanics (
  id             bigint generated always as identity primary key,
  as_of          date not null,
  mechanic       text not null,
  game_count     integer not null default 0 check (game_count >= 0),
  rising_count   integer not null default 0 check (rising_count >= 0),
  change         integer not null default 0,   -- game_count vs. the earlier snapshot
  example_games  jsonb not null default '[]',
  created_at     timestamptz not null default now(),
  unique (as_of, mechanic)
);

-- Weekly game briefs waiting for Kayden at the Tower (checkpoint 8 writes them).
create table if not exists briefs (
  id           uuid primary key default gen_random_uuid(),
  week_of      date not null,
  title        text not null,
  theme        text not null,
  core_loop    text not null,
  twist        text not null,
  templates    text[] not null default '{}',
  complexity   text not null check (complexity in ('Low', 'Medium', 'High')),
  evidence     jsonb not null default '[]',
  status       text not null default 'pending'
                 check (status in ('pending', 'approved', 'rejected', 'built')),
  feedback     text,
  created_at   timestamptz not null default now(),
  decided_at   timestamptz
);
create index if not exists briefs_status on briefs (status, week_of desc);
-- The game's UI theme for the house style (.claude/skills/roblox-ui-style):
-- {shop_title, mascot, decoration, accent}. Added Dec 11, 2026.
alter table briefs add column if not exists ui_theme jsonb not null default '{}';

-- The weekly report beside the briefs: the "big games worth a look" section and the
-- week's mechanic picture, for Kayden's own (non-slop) game ideas.
create table if not exists weekly_reports (
  id          bigint generated always as identity primary key,
  week_of     date not null unique,
  summary     text not null,
  big_games   jsonb not null default '[]',
  mechanics   jsonb not null default '[]',
  days_used   integer not null default 0 check (days_used >= 0),
  created_at  timestamptz not null default now()
);

-- Handoff records: how one factory passes work to the next.
create table if not exists handoffs (
  id                 uuid primary key default gen_random_uuid(),
  game               text not null,
  stage              text not null
                       check (stage in ('idea', 'template_depot', 'build', 'art', 'qa', 'publish', 'analytics')),
  status             text not null default 'queued'
                       check (status in ('queued', 'running', 'done', 'failed', 'waiting_on_kayden')),
  inputs             jsonb not null default '{}',
  outputs            jsonb not null default '{}',
  template_versions  jsonb not null default '{}',
  errors             jsonb not null default '[]',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index if not exists handoffs_game on handoffs (game, created_at desc);

-- Lock everything down: no policies means only the service role gets in.
alter table connection_checks   enable row level security;
alter table game_snapshots      enable row level security;
alter table daily_notes         enable row level security;
alter table trending_mechanics  enable row level security;
alter table briefs              enable row level security;
alter table weekly_reports      enable row level security;
alter table handoffs            enable row level security;

-- Newer Supabase projects don't give the server key (service_role) access to tables
-- made in SQL, so grant it here. Only service_role: anon/browser keys stay locked out.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant usage on schema public to service_role;
    grant all on all tables in schema public to service_role;
    grant all on all sequences in schema public to service_role;
  end if;
end $$;
