-- Circle owners can remove labels (#tags) they don't want in their circle.
--
-- Tags belong to the recipe and its author, and one recipe can sit in several
-- circles, so removing a label never rewrites anyone's recipe. Instead the
-- circle keeps a list of removed labels, and the app leaves them out of that
-- circle's filter chips and its recipe pages. The owner can put one back.
-- A removed label also stays hidden when new recipes (or the recipe reader's
-- suggestions) bring it in again.

create table public.circle_hidden_tags (
  circle_id uuid not null references public.circles (id) on delete cascade,
  tag text not null check (tag = lower(btrim(tag)) and char_length(tag) between 1 and 60),
  hidden_by uuid references public.profiles (id) on delete set null,
  hidden_at timestamptz not null default now(),
  primary key (circle_id, tag)
);

alter table public.circle_hidden_tags enable row level security;

create policy "hidden tags: members read" on public.circle_hidden_tags
  for select to authenticated using (private.is_circle_member(circle_id));
create policy "hidden tags: owner removes labels" on public.circle_hidden_tags
  for insert to authenticated
  with check (private.circle_role_of(circle_id) = 'owner' and hidden_by = (select auth.uid()));
create policy "hidden tags: owner puts labels back" on public.circle_hidden_tags
  for delete to authenticated using (private.circle_role_of(circle_id) = 'owner');

grant select, insert, delete on public.circle_hidden_tags to authenticated;
