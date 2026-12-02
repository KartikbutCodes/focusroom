create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null default '' check (char_length(nickname) <= 32),
  created_at timestamptz not null default now()
);

create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  invite_code text not null unique default upper(
    substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)
  ),
  owner_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, nickname)
  values (
    new.id,
    left(btrim(coalesce(new.raw_user_meta_data ->> 'nickname', '')), 32)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

insert into public.profiles (id, nickname)
select
  id,
  left(btrim(coalesce(raw_user_meta_data ->> 'nickname', '')), 32)
from auth.users
on conflict (id) do nothing;

create or replace function public.is_current_user_group_member(
  target_group_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.group_members
    where group_id = target_group_id
      and user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_current_user_group_member(uuid) from public, anon;
grant execute on function public.is_current_user_group_member(uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;

drop policy if exists "Users can read accessible profiles" on public.profiles;
create policy "Users can read accessible profiles"
  on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or exists (
      select 1
      from public.group_members own_membership
      join public.group_members visible_member
        on visible_member.group_id = own_membership.group_id
      where own_membership.user_id = (select auth.uid())
        and visible_member.user_id = profiles.id
    )
  );

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists "Group members can read their groups" on public.groups;
create policy "Group members can read their groups"
  on public.groups for select to authenticated
  using (public.is_current_user_group_member(id));

drop policy if exists "Group members can read membership" on public.group_members;
create policy "Group members can read membership"
  on public.group_members for select to authenticated
  using (public.is_current_user_group_member(group_id));

drop policy if exists "Users can leave their groups" on public.group_members;
create policy "Users can leave their groups"
  on public.group_members for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.profiles, public.groups, public.group_members from anon;
grant select, insert, update on public.profiles to authenticated;
grant select on public.groups to authenticated;
grant select, delete on public.group_members to authenticated;

create or replace function public.create_group(group_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  created_group_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in to create a group.';
  end if;

  if group_name is null or char_length(btrim(group_name)) not between 1 and 80 then
    raise exception 'Group name must be between 1 and 80 characters.';
  end if;

  insert into public.groups (name, owner_id)
  values (btrim(group_name), auth.uid())
  returning id into created_group_id;

  insert into public.group_members (group_id, user_id)
  values (created_group_id, auth.uid());

  return created_group_id;
end;
$$;

create or replace function public.join_group(code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  joined_group_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in to join a group.';
  end if;

  select id
  into joined_group_id
  from public.groups
  where invite_code = upper(btrim(code));

  if joined_group_id is null then
    raise exception 'Invalid invite code.';
  end if;

  insert into public.group_members (group_id, user_id)
  values (joined_group_id, auth.uid())
  on conflict (group_id, user_id) do nothing;

  return joined_group_id;
end;
$$;

revoke all on function public.create_group(text) from public, anon;
revoke all on function public.join_group(text) from public, anon;
grant execute on function public.create_group(text) to authenticated;
grant execute on function public.join_group(text) to authenticated;
