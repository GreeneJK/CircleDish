-- RLS isolation tests for Circle Dish.
-- Run against a database with the migrations applied. Everything happens in one
-- transaction that is rolled back, so it leaves no data behind. Any failed check
-- raises an exception naming the check.
--
--   psql "$DATABASE_URL" -f supabase/tests/rls_test.sql

begin;

create or replace function pg_temp.as_user(p uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
$$;
create or replace function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin
  if not coalesce(ok, false) then raise exception 'RLS CHECK FAILED: %', what; end if;
end;
$$;

-- Users: Jeremy (A), Sarah (B, also in A's circle), Outsider (C)
insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local', '{"full_name":"Jeremy"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local', '{"full_name":"Sarah"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000c', 'c@test.local', '{"full_name":"Outsider"}', 'authenticated', 'authenticated');

set local role authenticated;

-- A creates the family circle and two recipes
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into public.circles (id, name, owner_id) values
  ('10000000-0000-0000-0000-000000000001', 'Greene Family Kitchen', '00000000-0000-0000-0000-00000000000a');
select pg_temp.check((select role from public.circle_members where circle_id = '10000000-0000-0000-0000-000000000001' and user_id = auth.uid()) = 'owner', 'creator becomes owner');

insert into public.recipes (id, author_id, title, credit_name, visibility, ingredients) values
  ('20000000-0000-0000-0000-000000000001', auth.uid(), 'Grandma Ruth''s Lasagna', 'Grandma Ruth', 'shareable',
   '[{"title":null,"items":[{"qty":"1","unit":"lb","item":"ricotta","note":""}]}]'),
  ('20000000-0000-0000-0000-000000000002', auth.uid(), 'Secret Chili', null, 'private', '[]');
insert into public.recipe_circles (recipe_id, circle_id, added_by) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', auth.uid()),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', auth.uid());

-- Public is switched off at launch
do $$ begin
  begin
    insert into public.recipes (author_id, title, visibility) values (auth.uid(), 'Nope', 'public');
    raise exception 'RLS CHECK FAILED: public visibility should be rejected';
  exception when check_violation then null;
  end;
end $$;

-- Published Shareable cannot go back to Private
do $$ begin
  begin
    update public.recipes set visibility = 'private' where id = '20000000-0000-0000-0000-000000000001';
    raise exception 'RLS CHECK FAILED: shareable -> private should be rejected';
  exception when check_violation then null;
  end;
end $$;

-- A invites B with a link
insert into public.circle_invites (circle_id, created_by, token) values
  ('10000000-0000-0000-0000-000000000001', auth.uid(), 'test-invite-token');

-- C (outsider) sees nothing
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.check((select count(*) from public.circles) = 0, 'outsider cannot see circles');
select pg_temp.check((select count(*) from public.recipes) = 0, 'outsider cannot see recipes');
select pg_temp.check((select count(*) from public.circle_members) = 0, 'outsider cannot see members');
select pg_temp.check((select count(*) from public.profiles) = 1, 'outsider sees only own profile');
select pg_temp.check((select count(*) from public.circle_invites) = 0, 'outsider cannot list invites');
-- outsider cannot push a recipe into a circle they are not in
do $$ begin
  begin
    insert into public.recipe_circles (recipe_id, circle_id, added_by) values
      ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', auth.uid());
    raise exception 'RLS CHECK FAILED: outsider shared into a foreign circle';
  exception when insufficient_privilege then null;
  end;
end $$;
-- outsider cannot add themselves as a member directly
do $$ begin
  begin
    insert into public.circle_members (circle_id, user_id) values ('10000000-0000-0000-0000-000000000001', auth.uid());
    raise exception 'RLS CHECK FAILED: outsider joined without invite';
  exception when insufficient_privilege then null;
  end;
end $$;

-- B joins through the invite
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.check((select valid from public.get_invite('test-invite-token')), 'invite is valid');
select pg_temp.check(public.accept_invite('test-invite-token') = '10000000-0000-0000-0000-000000000001', 'accept invite');
select pg_temp.check((select count(*) from public.recipes) = 2, 'member sees both circle recipes');
select pg_temp.check((select count(*) from public.profiles) = 2, 'member sees circle-mate profiles');

-- Labels: only the owner removes or puts back a label; members only see the list
do $$ begin
  begin
    insert into public.circle_hidden_tags (circle_id, tag, hidden_by) values
      ('10000000-0000-0000-0000-000000000001', 'easy', auth.uid());
    raise exception 'RLS CHECK FAILED: member removed a label';
  exception when insufficient_privilege then null;
  end;
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into public.circle_hidden_tags (circle_id, tag, hidden_by) values
  ('10000000-0000-0000-0000-000000000001', 'easy', auth.uid()),
  ('10000000-0000-0000-0000-000000000001', 'weeknight', auth.uid());
do $$ begin
  begin
    insert into public.circle_hidden_tags (circle_id, tag, hidden_by) values ('10000000-0000-0000-0000-000000000001', ' Easy', auth.uid());
    raise exception 'RLS CHECK FAILED: label stored without normalising';
  exception when check_violation then null;
  end;
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.check((select count(*) from public.circle_hidden_tags) = 2, 'member sees removed labels');
delete from public.circle_hidden_tags where tag = 'easy';
select pg_temp.check((select count(*) from public.circle_hidden_tags) = 2, 'member cannot put a label back');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.check((select count(*) from public.circle_hidden_tags) = 0, 'outsider cannot see removed labels');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
delete from public.circle_hidden_tags where tag = 'weeknight';
select pg_temp.check((select count(*) from public.circle_hidden_tags) = 1, 'owner puts a label back');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');

-- B comments in the family circle
insert into public.recipe_comments (recipe_id, circle_id, author_id, kind, body) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', auth.uid(), 'made_it', 'Made it Sunday!');
select pg_temp.check((select author_name from public.recipe_comments limit 1) = 'Sarah', 'comment author snapshot');

-- B cannot edit A's recipe
update public.recipes set title = 'Hacked' where id = '20000000-0000-0000-0000-000000000001';
select pg_temp.check((select title from public.recipes where id = '20000000-0000-0000-0000-000000000001') = 'Grandma Ruth''s Lasagna', 'member cannot edit others recipe');

-- B starts her own circle and brings recipes: Shareable yes, Private no
insert into public.circles (id, name, owner_id) values
  ('10000000-0000-0000-0000-000000000002', 'Sarah and Mike''s Kitchen', auth.uid());
insert into public.recipe_circles (recipe_id, circle_id, added_by) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', auth.uid());
do $$ begin
  begin
    insert into public.recipe_circles (recipe_id, circle_id, added_by) values
      ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', auth.uid());
    raise exception 'RLS CHECK FAILED: private recipe was carried to another circle';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Comments are per circle: the family comment is not visible from Sarah's circle thread
select pg_temp.check((select count(*) from public.recipe_comments where circle_id = '10000000-0000-0000-0000-000000000002') = 0, 'comments stay in their circle');

-- Search finds recipes by ingredient
select pg_temp.check((select count(*) from public.search_circle_recipes('10000000-0000-0000-0000-000000000001', 'ricotta')) = 1, 'search by ingredient');

-- A is not in Sarah's circle: cannot see it or its comments
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.check((select count(*) from public.circles) = 1, 'A sees only own circle');

-- C still sees nothing
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.check((select count(*) from public.recipes) = 0, 'outsider still sees no recipes');
select pg_temp.check((select count(*) from public.recipe_comments) = 0, 'outsider sees no comments');

-- A leaves the family circle -> B (only other member) becomes owner, recipes stay
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
delete from public.circle_members where circle_id = '10000000-0000-0000-0000-000000000001' and user_id = auth.uid();
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.check((select role from public.circle_members where circle_id = '10000000-0000-0000-0000-000000000001' and user_id = auth.uid()) = 'owner', 'ownership passes on when owner leaves');
select pg_temp.check((select count(*) from public.recipe_circles where circle_id = '10000000-0000-0000-0000-000000000001') = 2, 'recipes stay after author leaves');
-- B is now steward of A's lasagna (A is in none of the circles holding it)
update public.recipes set summary = 'Stewarded' where id = '20000000-0000-0000-0000-000000000001';
select pg_temp.check((select summary from public.recipes where id = '20000000-0000-0000-0000-000000000001') = 'Stewarded', 'owner stewards departed member recipe');

-- Account deletion keeps recipes
reset role;
delete from auth.users where id = '00000000-0000-0000-0000-00000000000a';
set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.check((select count(*) from public.recipes where author_id is null) = 2, 'recipes survive account deletion');
select pg_temp.check((select author_name from public.recipes where id = '20000000-0000-0000-0000-000000000001') = 'Jeremy', 'author name kept');

select 'ALL RLS CHECKS PASSED' as result;
rollback;
