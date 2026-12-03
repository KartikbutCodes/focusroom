create table if not exists public.group_sessions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  started_at timestamptz not null,
  focused_ms bigint not null check (focused_ms >= 0),
  completed boolean not null default false,
  distractions integer check (distractions is null or distractions >= 0),
  away_ms bigint check (away_ms is null or away_ms >= 0),
  created_at timestamptz not null default now()
);

alter table public.group_sessions
  add column if not exists distractions integer
  check (distractions is null or distractions >= 0);

alter table public.group_sessions
  add column if not exists away_ms bigint
  check (away_ms is null or away_ms >= 0);

alter table public.group_sessions enable row level security;

revoke all on public.group_sessions from public, anon;
grant select, insert on public.group_sessions to authenticated;

drop policy if exists "Group members can read sessions"
  on public.group_sessions;
create policy "Group members can read sessions"
  on public.group_sessions for select to authenticated
  using (public.is_current_user_group_member(group_id));

drop policy if exists "Users can add their own group sessions"
  on public.group_sessions;
create policy "Users can add their own group sessions"
  on public.group_sessions for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.is_current_user_group_member(group_id)
  );
