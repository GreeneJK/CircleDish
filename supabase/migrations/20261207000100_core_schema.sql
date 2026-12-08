-- Circle Dish core schema (fresh start for the CircleDish2 project).
--
-- Model
--   profiles          one per auth user
--   circles           private groups (owner / admin / member)
--   circle_members    membership + role
--   circle_invites    link or email invites, accepted through accept_invite()
--   recipes           owned by an author; visibility private | shareable | public
--   recipe_circles    which circles a recipe is shared into (shared, never copied)
--   recipe_photos     original card scans + food photos. circle_id NULL = travels
--                     with the recipe; circle_id set = belongs to that circle only
--   recipe_comments   per-circle comments, "Made it" notes and circle stories
--
-- RLS design: every policy calls SECURITY DEFINER helpers in the private schema,
-- so no policy ever queries a table that is itself protected by a policy that
-- refers back to it (the 2025 schema's circle_members policy recursed).

create extension if not exists pg_trgm with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.circle_role as enum ('owner', 'admin', 'member');
create type public.recipe_visibility as enum ('private', 'shareable', 'public');
create type public.recipe_status as enum ('draft', 'published');
create type public.recipe_source as enum ('typed', 'card', 'link');
create type public.photo_kind as enum ('original', 'food');
create type public.comment_kind as enum ('comment', 'made_it', 'story');

-- ---------------------------------------------------------------------------
-- App settings (feature switches enforced in the database)
-- ---------------------------------------------------------------------------
create table private.app_settings (
  key text primary key,
  value jsonb not null
);
insert into private.app_settings (key, value) values ('public_recipes_enabled', 'false');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  avatar_path text,
  terms_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.circles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  description text check (char_length(description) <= 500),
  cover_path text,
  owner_id uuid references public.profiles (id) on delete set null,
  members_can_invite boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.circle_members (
  circle_id uuid not null references public.circles (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.circle_role not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (circle_id, user_id)
);
create index circle_members_user_idx on public.circle_members (user_id);

create table public.circle_invites (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles (id) on delete cascade,
  token text not null unique default encode(extensions.gen_random_bytes(16), 'hex'),
  email text,
  role public.circle_role not null default 'member' check (role <> 'owner'),
  created_by uuid references public.profiles (id) on delete set null,
  expires_at timestamptz not null default now() + interval '30 days',
  max_uses integer check (max_uses is null or max_uses > 0),
  use_count integer not null default 0,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index circle_invites_circle_idx on public.circle_invites (circle_id);

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references public.profiles (id) on delete set null,
  author_name text not null default '',
  title text not null check (char_length(title) between 1 and 200),
  summary text check (char_length(summary) <= 2000),
  credit_name text check (char_length(credit_name) <= 120),
  credit_note text check (char_length(credit_note) <= 200),
  origin_story text check (char_length(origin_story) <= 20000),
  servings text check (char_length(servings) <= 60),
  prep_minutes integer check (prep_minutes is null or prep_minutes between 0 and 10000),
  cook_minutes integer check (cook_minutes is null or cook_minutes between 0 and 10000),
  -- [{ "title": "For the frosting" | null, "items": [{ "qty": "1 1/2", "unit": "cups", "item": "flour", "note": "sifted" }] }]
  ingredients jsonb not null default '[]'::jsonb check (jsonb_typeof(ingredients) = 'array'),
  -- [{ "title": null, "steps": ["Preheat the oven..."] }]
  steps jsonb not null default '[]'::jsonb check (jsonb_typeof(steps) = 'array'),
  tags text[] not null default '{}',
  notes text check (char_length(notes) <= 5000),
  visibility public.recipe_visibility not null default 'shareable',
  status public.recipe_status not null default 'published',
  source public.recipe_source not null default 'typed',
  source_url text,
  published_at timestamptz,
  search tsvector,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index recipes_author_idx on public.recipes (author_id);
create index recipes_search_idx on public.recipes using gin (search);
create index recipes_title_trgm_idx on public.recipes using gin (title extensions.gin_trgm_ops);

create table public.recipe_circles (
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  circle_id uuid not null references public.circles (id) on delete cascade,
  added_by uuid references public.profiles (id) on delete set null,
  added_at timestamptz not null default now(),
  primary key (recipe_id, circle_id)
);
create index recipe_circles_circle_idx on public.recipe_circles (circle_id, added_at desc);

create table public.recipe_photos (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  circle_id uuid references public.circles (id) on delete cascade,
  kind public.photo_kind not null default 'food',
  storage_path text not null,
  caption text check (char_length(caption) <= 500),
  position integer not null default 0,
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index recipe_photos_recipe_idx on public.recipe_photos (recipe_id, position);
create index recipe_photos_circle_idx on public.recipe_photos (circle_id);
create index recipe_photos_path_idx on public.recipe_photos (storage_path);

create table public.recipe_comments (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  circle_id uuid not null references public.circles (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  author_name text not null default '',
  kind public.comment_kind not null default 'comment',
  body text not null default '' check (char_length(body) <= 10000),
  photo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index recipe_comments_thread_idx on public.recipe_comments (recipe_id, circle_id, created_at);
create index recipe_comments_photo_idx on public.recipe_comments (photo_path) where photo_path is not null;

-- ---------------------------------------------------------------------------
-- RLS helper functions (SECURITY DEFINER, fixed search_path, private schema)
-- ---------------------------------------------------------------------------
create or replace function private.is_circle_member(p_circle uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.circle_members m
    where m.circle_id = p_circle and m.user_id = (select auth.uid())
  );
$$;

create or replace function private.circle_role_of(p_circle uuid)
returns public.circle_role language sql stable security definer set search_path = '' as $$
  select m.role from public.circle_members m
  where m.circle_id = p_circle and m.user_id = (select auth.uid());
$$;

create or replace function private.is_circle_admin(p_circle uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.circle_role_of(p_circle) in ('owner', 'admin'), false);
$$;

create or replace function private.shares_circle_with(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.circle_members mine
    join public.circle_members theirs on theirs.circle_id = mine.circle_id
    where mine.user_id = (select auth.uid()) and theirs.user_id = p_user
  );
$$;

create or replace function private.public_recipes_enabled()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select value = 'true'::jsonb from private.app_settings where key = 'public_recipes_enabled'), false);
$$;

-- Can the current user read this recipe?
create or replace function private.can_view_recipe(p_recipe uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.recipes r
    where r.id = p_recipe
      and (
        r.author_id = (select auth.uid())
        or (
          r.status = 'published'
          and exists (
            select 1
            from public.recipe_circles rc
            join public.circle_members m on m.circle_id = rc.circle_id
            where rc.recipe_id = r.id and m.user_id = (select auth.uid())
          )
        )
      )
  );
$$;

-- Is the recipe in this circle, and is the current user a member of it?
create or replace function private.can_view_recipe_in_circle(p_recipe uuid, p_circle uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.recipe_circles rc
    join public.recipes r on r.id = rc.recipe_id
    join public.circle_members m on m.circle_id = rc.circle_id
    where rc.recipe_id = p_recipe and rc.circle_id = p_circle
      and m.user_id = (select auth.uid())
      and (r.status = 'published' or r.author_id = (select auth.uid()))
  );
$$;

-- Author, or a steward: an owner/admin of a circle holding the recipe when the
-- author has deleted their account or is no longer in any circle that holds it.
create or replace function private.can_edit_recipe(p_recipe uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.recipes r
    where r.id = p_recipe
      and (
        r.author_id = (select auth.uid())
        or (
          exists (
            select 1
            from public.recipe_circles rc
            join public.circle_members m on m.circle_id = rc.circle_id
            where rc.recipe_id = r.id
              and m.user_id = (select auth.uid())
              and m.role in ('owner', 'admin')
          )
          and (
            r.author_id is null
            or not exists (
              select 1
              from public.recipe_circles rc2
              join public.circle_members am on am.circle_id = rc2.circle_id
              where rc2.recipe_id = r.id and am.user_id = r.author_id
            )
          )
        )
      )
  );
$$;

-- Storage: may the current user read this object?
create or replace function private.can_view_media(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select
    split_part(p_path, '/', 1) = (select auth.uid())::text
    or exists (
      select 1 from public.recipe_photos p
      where p.storage_path = p_path
        and (
          (p.circle_id is null and private.can_view_recipe(p.recipe_id))
          or (p.circle_id is not null and private.can_view_recipe_in_circle(p.recipe_id, p.circle_id))
        )
    )
    or exists (
      select 1 from public.recipe_comments c
      where c.photo_path = p_path and private.can_view_recipe_in_circle(c.recipe_id, c.circle_id)
    )
    or exists (
      select 1 from public.circles c
      where c.cover_path = p_path and private.is_circle_member(c.id)
    )
    or exists (
      select 1 from public.profiles pr
      where pr.avatar_path = p_path and private.shares_circle_with(pr.id)
    );
$$;

grant execute on all functions in schema private to authenticated;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
create or replace function private.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();
create trigger circles_touch before update on public.circles
  for each row execute function private.touch_updated_at();
create trigger recipes_touch before update on public.recipes
  for each row execute function private.touch_updated_at();
create trigger recipe_comments_touch before update on public.recipe_comments
  for each row execute function private.touch_updated_at();

-- New auth user -> profile
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), nullif(new.raw_user_meta_data ->> 'name', ''), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- New circle -> creator becomes owner
create or replace function private.handle_new_circle()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.circle_members (circle_id, user_id, role)
  values (new.id, new.owner_id, 'owner')
  on conflict (circle_id, user_id) do update set role = 'owner';
  return new;
end;
$$;
create trigger on_circle_created after insert on public.circles
  for each row execute function private.handle_new_circle();

-- Owner leaves or deletes their account -> promote the longest-standing admin,
-- else the longest-standing member, so a circle is never orphaned.
create or replace function private.handle_member_removed()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  next_owner uuid;
begin
  if old.role = 'owner' then
    select m.user_id into next_owner
    from public.circle_members m
    where m.circle_id = old.circle_id
    order by (m.role = 'admin') desc, m.joined_at asc
    limit 1;

    if next_owner is not null then
      update public.circle_members set role = 'owner'
      where circle_id = old.circle_id and user_id = next_owner;
      update public.circles set owner_id = next_owner where id = old.circle_id;
    else
      update public.circles set owner_id = null where id = old.circle_id;
    end if;
  end if;
  return old;
end;
$$;
create trigger on_circle_member_removed after delete on public.circle_members
  for each row execute function private.handle_member_removed();

-- Recipes: author name snapshot, publish timestamp, visibility rules, search.
create or replace function private.recipes_before_write()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.author_id is not null then
      select coalesce(p.display_name, '') into new.author_name
      from public.profiles p where p.id = new.author_id;
    end if;
  else
    -- Authorship never changes hands (it only clears when the author's account is deleted).
    if new.author_id is not null and new.author_id is distinct from old.author_id then
      new.author_id := old.author_id;
    end if;
    -- Shareable/Public cannot be taken back to Private once published (launch rule).
    if old.status = 'published' and old.visibility <> 'private' and new.visibility = 'private' then
      raise exception 'A published Shareable recipe cannot be made Private'
        using errcode = 'check_violation';
    end if;
  end if;

  if new.visibility = 'public' and not private.public_recipes_enabled() then
    raise exception 'Public recipes are not available yet'
      using errcode = 'check_violation';
  end if;

  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;

  new.search :=
    setweight(to_tsvector('english', coalesce(new.title, '')), 'A')
    || setweight(to_tsvector('english', coalesce(new.credit_name, '') || ' ' || coalesce(new.author_name, '')), 'A')
    || setweight(to_tsvector('english', array_to_string(new.tags, ' ')), 'B')
    || setweight(jsonb_to_tsvector('english', new.ingredients, '["string"]'), 'B')
    || setweight(to_tsvector('english', coalesce(new.summary, '')), 'C');
  return new;
end;
$$;
create trigger recipes_before_write before insert or update on public.recipes
  for each row execute function private.recipes_before_write();

create or replace function private.comments_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select coalesce(p.display_name, '') into new.author_name
  from public.profiles p where p.id = new.author_id;
  return new;
end;
$$;
create trigger comments_before_insert before insert on public.recipe_comments
  for each row execute function private.comments_before_insert();

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.circles enable row level security;
alter table public.circle_members enable row level security;
alter table public.circle_invites enable row level security;
alter table public.recipes enable row level security;
alter table public.recipe_circles enable row level security;
alter table public.recipe_photos enable row level security;
alter table public.recipe_comments enable row level security;

-- profiles
create policy "profiles: read self and circle-mates" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or private.shares_circle_with(id));
create policy "profiles: update self" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- circles
create policy "circles: members read" on public.circles
  for select to authenticated using (private.is_circle_member(id));
create policy "circles: signed-in users create, as owner" on public.circles
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "circles: owner and admins update" on public.circles
  for update to authenticated
  using (private.is_circle_admin(id)) with check (private.is_circle_admin(id));
create policy "circles: owner deletes" on public.circles
  for delete to authenticated using (private.circle_role_of(id) = 'owner');

-- circle_members (inserts only through triggers and accept_invite())
create policy "members: circle-mates read" on public.circle_members
  for select to authenticated using (private.is_circle_member(circle_id));
create policy "members: leave, or admins remove non-owners" on public.circle_members
  for delete to authenticated
  using (
    user_id = (select auth.uid())
    or (private.is_circle_admin(circle_id) and role <> 'owner')
  );
create policy "members: owner changes roles" on public.circle_members
  for update to authenticated
  using (private.circle_role_of(circle_id) = 'owner')
  with check (private.circle_role_of(circle_id) = 'owner' and role <> 'owner');

-- circle_invites
create policy "invites: members read" on public.circle_invites
  for select to authenticated using (private.is_circle_member(circle_id));
create policy "invites: admins, or members when allowed, create" on public.circle_invites
  for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and (
      private.is_circle_admin(circle_id)
      or (
        role = 'member'
        and private.is_circle_member(circle_id)
        and exists (select 1 from public.circles c where c.id = circle_id and c.members_can_invite)
      )
    )
  );
create policy "invites: creator or admins revoke" on public.circle_invites
  for update to authenticated
  using (created_by = (select auth.uid()) or private.is_circle_admin(circle_id))
  with check (created_by = (select auth.uid()) or private.is_circle_admin(circle_id));
create policy "invites: creator or admins delete" on public.circle_invites
  for delete to authenticated
  using (created_by = (select auth.uid()) or private.is_circle_admin(circle_id));

-- recipes
create policy "recipes: author and circle members read" on public.recipes
  for select to authenticated using (private.can_view_recipe(id));
create policy "recipes: create as yourself" on public.recipes
  for insert to authenticated with check (author_id = (select auth.uid()));
create policy "recipes: author or steward edits" on public.recipes
  for update to authenticated
  using (private.can_edit_recipe(id)) with check (private.can_edit_recipe(id));
create policy "recipes: author deletes" on public.recipes
  for delete to authenticated using (author_id = (select auth.uid()));

-- recipe_circles: share own recipes anywhere you belong; others' only if Shareable.
create policy "recipe_circles: members read" on public.recipe_circles
  for select to authenticated
  using (private.is_circle_member(circle_id) or private.can_edit_recipe(recipe_id));
create policy "recipe_circles: share into your circles" on public.recipe_circles
  for insert to authenticated
  with check (
    added_by = (select auth.uid())
    and private.is_circle_member(circle_id)
    and exists (
      select 1 from public.recipes r
      where r.id = recipe_id
        and (
          r.author_id = (select auth.uid())
          or (r.visibility in ('shareable', 'public') and r.status = 'published' and private.can_view_recipe(r.id))
        )
    )
  );
create policy "recipe_circles: author, adder or circle admins remove" on public.recipe_circles
  for delete to authenticated
  using (
    added_by = (select auth.uid())
    or private.is_circle_admin(circle_id)
    or exists (select 1 from public.recipes r where r.id = recipe_id and r.author_id = (select auth.uid()))
  );

-- recipe_photos
create policy "photos: readers of the recipe (or circle) read" on public.recipe_photos
  for select to authenticated
  using (
    (circle_id is null and private.can_view_recipe(recipe_id))
    or (circle_id is not null and private.can_view_recipe_in_circle(recipe_id, circle_id))
  );
create policy "photos: editors add recipe photos, members add circle photos" on public.recipe_photos
  for insert to authenticated
  with check (
    uploaded_by = (select auth.uid())
    and split_part(storage_path, '/', 1) = (select auth.uid())::text
    and (
      (circle_id is null and private.can_edit_recipe(recipe_id))
      or (circle_id is not null and private.can_view_recipe_in_circle(recipe_id, circle_id))
    )
  );
create policy "photos: editors update" on public.recipe_photos
  for update to authenticated
  using (uploaded_by = (select auth.uid()) or (circle_id is null and private.can_edit_recipe(recipe_id)))
  with check (uploaded_by = (select auth.uid()) or (circle_id is null and private.can_edit_recipe(recipe_id)));
create policy "photos: uploader, editors or circle admins delete" on public.recipe_photos
  for delete to authenticated
  using (
    uploaded_by = (select auth.uid())
    or (circle_id is null and private.can_edit_recipe(recipe_id))
    or (circle_id is not null and private.is_circle_admin(circle_id))
  );

-- recipe_comments
create policy "comments: circle members read" on public.recipe_comments
  for select to authenticated using (private.can_view_recipe_in_circle(recipe_id, circle_id));
create policy "comments: circle members write as themselves" on public.recipe_comments
  for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and private.can_view_recipe_in_circle(recipe_id, circle_id)
    and (photo_path is null or split_part(photo_path, '/', 1) = (select auth.uid())::text)
  );
create policy "comments: authors edit" on public.recipe_comments
  for update to authenticated
  using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));
create policy "comments: authors or circle admins delete" on public.recipe_comments
  for delete to authenticated
  using (author_id = (select auth.uid()) or private.is_circle_admin(circle_id));

-- Lock down: anon gets nothing at all in public.
revoke all on all tables in schema public from anon;

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------

-- What a signed-in person sees before accepting an invite.
create or replace function public.get_invite(p_token text)
returns table (circle_id uuid, circle_name text, circle_description text, invited_by text, member_count bigint, valid boolean)
language sql stable security definer set search_path = '' as $$
  select
    c.id, c.name, c.description,
    coalesce(p.display_name, ''),
    (select count(*) from public.circle_members m where m.circle_id = c.id),
    (i.revoked_at is null and i.expires_at > now() and (i.max_uses is null or i.use_count < i.max_uses))
  from public.circle_invites i
  join public.circles c on c.id = i.circle_id
  left join public.profiles p on p.id = i.created_by
  where i.token = p_token;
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

  if exists (select 1 from public.circle_members where circle_id = inv.circle_id and user_id = uid) then
    return inv.circle_id;
  end if;

  insert into public.circle_members (circle_id, user_id, role) values (inv.circle_id, uid, inv.role);
  update public.circle_invites set use_count = use_count + 1 where id = inv.id;
  return inv.circle_id;
end;
$$;

-- Transfer ownership (owner only).
create or replace function public.transfer_circle_ownership(p_circle uuid, p_new_owner uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if private.circle_role_of(p_circle) is distinct from 'owner' then
    raise exception 'Only the owner can transfer the circle' using errcode = '42501';
  end if;
  if not exists (select 1 from public.circle_members where circle_id = p_circle and user_id = p_new_owner) then
    raise exception 'That person is not in this circle' using errcode = 'P0002';
  end if;
  update public.circle_members set role = 'admin' where circle_id = p_circle and user_id = auth.uid();
  update public.circle_members set role = 'owner' where circle_id = p_circle and user_id = p_new_owner;
  update public.circles set owner_id = p_new_owner where id = p_circle;
end;
$$;

revoke execute on function public.get_invite(text) from public, anon;
revoke execute on function public.accept_invite(text) from public, anon;
revoke execute on function public.transfer_circle_ownership(uuid, uuid) from public, anon;
grant execute on function public.get_invite(text) to authenticated;
grant execute on function public.accept_invite(text) to authenticated;
grant execute on function public.transfer_circle_ownership(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: one private bucket, objects under "<user id>/..."
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'recipe-media', 'recipe-media', false, 15728640,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do nothing;

create policy "recipe-media: upload to own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'recipe-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "recipe-media: read what you can see" on storage.objects
  for select to authenticated
  using (bucket_id = 'recipe-media' and private.can_view_media(name));
create policy "recipe-media: delete own files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'recipe-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
