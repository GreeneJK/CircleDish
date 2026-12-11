-- Regression fixes from the Dec 10 run.
--
-- 1. Email invites are bound to the address they were sent to (INV-13b). Before this, an unaccepted
--    email invite worked like a bearer token: anyone signed in could open it, join, and use it up.
--    Now only someone signed in with the invited email can join with it. Share links (no email) stay
--    "anyone with the link can join", which the invite screen says.
-- 2. recipe_origin(): the circle a recipe was first shared in, so a recipe brought into another
--    circle can say "Originally shared in ...".

create or replace function private.current_email()
returns text language sql stable security definer set search_path = '' as $$
  select lower(btrim(u.email)) from auth.users u where u.id = (select auth.uid());
$$;

-- "maria@gmail.com" -> "m•••@gmail.com"
create or replace function private.mask_email(p_email text)
returns text language sql immutable set search_path = '' as $$
  select case
    when p_email is null or position('@' in p_email) < 2 then null
    else left(p_email, 1) || '•••' || substr(p_email, position('@' in p_email))
  end;
$$;

-- The return type changes, so the old function has to go first.
drop function if exists public.get_invite(text);

-- What a signed-in person sees before accepting an invite. When an email invite was sent to someone
-- else, nothing about the circle is returned: only who sent it and a masked form of the address.
create function public.get_invite(p_token text)
returns table (
  circle_id uuid,
  circle_name text,
  circle_description text,
  invited_by text,
  member_count bigint,
  valid boolean,
  for_you boolean,
  open_link boolean,
  invited_email_hint text
)
language sql stable security definer set search_path = '' as $$
  with inv as (
    select
      i.*,
      (i.email is null or lower(btrim(i.email)) = private.current_email()) as mine
    from public.circle_invites i
    where i.token = p_token
  )
  select
    case when inv.mine then c.id end,
    case when inv.mine then c.name end,
    case when inv.mine then c.description end,
    coalesce(p.display_name, ''),
    case when inv.mine then (select count(*) from public.circle_members m where m.circle_id = c.id) end,
    (inv.revoked_at is null and inv.expires_at > now() and (inv.max_uses is null or inv.use_count < inv.max_uses)),
    inv.mine,
    inv.email is null,
    case when inv.mine then null else private.mask_email(lower(btrim(inv.email))) end
  from inv
  join public.circles c on c.id = inv.circle_id
  left join public.profiles p on p.id = inv.created_by;
$$;

create or replace function public.accept_invite(p_token text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  inv public.circle_invites%rowtype;
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Sign in first' using errcode = '28000';
  end if;

  select * into inv from public.circle_invites where token = p_token for update;
  if not found or inv.revoked_at is not null or inv.expires_at <= now()
     or (inv.max_uses is not null and inv.use_count >= inv.max_uses) then
    raise exception 'This invite link has expired. Ask for a new one.' using errcode = 'P0002';
  end if;

  -- An email invite only works for the person it was sent to. The invite is left untouched.
  if inv.email is not null and lower(btrim(inv.email)) is distinct from private.current_email() then
    raise exception 'This invite was sent to a different email address.' using errcode = '42501';
  end if;

  if exists (select 1 from public.circle_members where circle_id = inv.circle_id and user_id = uid) then
    return inv.circle_id;
  end if;

  insert into public.circle_members (circle_id, user_id, role) values (inv.circle_id, uid, inv.role);
  update public.circle_invites set use_count = use_count + 1 where id = inv.id;
  return inv.circle_id;
end;
$$;

-- The circle a recipe was first shared into, for anyone who can see the recipe.
create or replace function public.recipe_origin(p_recipe uuid)
returns table (circle_id uuid, circle_name text, owner_name text, shared_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.id, c.name, coalesce(p.display_name, ''), rc.added_at
  from public.recipe_circles rc
  join public.circles c on c.id = rc.circle_id
  left join public.profiles p on p.id = c.owner_id
  where rc.recipe_id = p_recipe and private.can_view_recipe(p_recipe)
  order by rc.added_at asc
  limit 1;
$$;

revoke execute on function private.current_email() from public, anon;
revoke execute on function public.get_invite(text) from public, anon;
revoke execute on function public.accept_invite(text) from public, anon;
revoke execute on function public.recipe_origin(uuid) from public, anon;
grant execute on function private.current_email() to authenticated;
grant execute on function public.get_invite(text) to authenticated;
grant execute on function public.accept_invite(text) to authenticated;
grant execute on function public.recipe_origin(uuid) to authenticated;
