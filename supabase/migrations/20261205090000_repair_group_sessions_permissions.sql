-- Restore the intended API privileges and row-level rules for shared stats.
-- This is safe to apply more than once and does not grant access to anon or public.
begin;

grant usage on schema public to authenticated;

alter table public.group_sessions enable row level security;
revoke all on table public.group_sessions from public, anon, authenticated;
grant select, insert on table public.group_sessions to authenticated;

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

commit;
