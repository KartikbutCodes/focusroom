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

  if coalesce((select auth.jwt() ->> 'is_anonymous'), 'false') = 'true' then
    raise exception 'Guest accounts cannot create groups.';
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

revoke all on function public.create_group(text) from public, anon;
grant execute on function public.create_group(text) to authenticated;
