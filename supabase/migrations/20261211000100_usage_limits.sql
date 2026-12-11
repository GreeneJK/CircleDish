-- ---------------------------------------------------------------------------
-- Daily usage caps for things that cost money: the recipe reader (AI Gateway)
-- and invite emails (Resend). Limits and exempt accounts live in
-- private.app_settings so they can be changed with one UPDATE, no deploy.
--
--   update private.app_settings set value = jsonb_set(value, '{scan,per_user_day}', '50')
--     where key = 'usage_limits';
--   update private.app_settings set value = '["<muse user uuid>"]' where key = 'usage_exempt_users';
--
-- Test accounts are exempt by user id, or by an email LIKE pattern (muse signs up fresh
-- plus-addresses each run). Only someone who receives mail at that inbox can sign in as them.
-- ---------------------------------------------------------------------------

create table private.usage_events (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  kind text not null check (kind in ('scan', 'invite_email')),
  units int not null check (units > 0),
  created_at timestamptz not null default now()
);
create index usage_events_kind_time on private.usage_events (kind, created_at);
create index usage_events_user_kind_time on private.usage_events (user_id, kind, created_at);
revoke all on private.usage_events from public, anon, authenticated;
alter table private.usage_events enable row level security;

-- scan: one unit per read (up to 5 files each).
-- invite_email: one unit per email. Site cap stays under Resend's free 100/day,
-- which also carries everyone's sign-in emails.
insert into private.app_settings (key, value) values
  ('usage_limits', '{"scan": {"per_user_day": 30, "site_day": 300}, "invite_email": {"per_user_day": 25, "site_day": 70}}'),
  ('usage_exempt_users', '[]'),
  ('usage_exempt_email_patterns', '["jimmyblazeagent+%@gmail.com"]')
on conflict (key) do nothing;

-- Records usage for the signed-in user if it fits under both caps (rolling 24 hours).
-- Returns 'ok', 'user_limit' or 'site_limit'. Exempt users (test accounts) always get 'ok'
-- and are not counted. Limits come from the database, never from the caller.
create or replace function public.claim_usage(p_kind text, p_units int default 1)
returns text language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  lim jsonb;
  user_used int;
  site_used int;
begin
  if uid is null then
    raise exception 'Sign in first' using errcode = '28000';
  end if;
  if p_units is null or p_units < 1 or p_units > 25 then
    raise exception 'Bad units' using errcode = '22023';
  end if;

  if exists (
    select 1 from private.app_settings
    where key = 'usage_exempt_users' and value ? uid::text
  ) or exists (
    select 1
    from auth.users u
    cross join private.app_settings s
    cross join lateral jsonb_array_elements_text(s.value) as pat(pattern)
    where u.id = uid and s.key = 'usage_exempt_email_patterns'
      and u.email_confirmed_at is not null
      and lower(u.email) like lower(pat.pattern)
  ) then
    return 'ok';
  end if;

  select value -> p_kind into lim from private.app_settings where key = 'usage_limits';
  if lim is null then
    raise exception 'Unknown usage kind' using errcode = '22023';
  end if;

  -- One claim per kind at a time, so parallel requests can't slip past the caps.
  perform pg_advisory_xact_lock(hashtext('claim_usage:' || p_kind));

  select coalesce(sum(units), 0) into user_used from private.usage_events
  where user_id = uid and kind = p_kind and created_at > now() - interval '24 hours';
  if user_used + p_units > (lim ->> 'per_user_day')::int then
    return 'user_limit';
  end if;

  select coalesce(sum(units), 0) into site_used from private.usage_events
  where kind = p_kind and created_at > now() - interval '24 hours';
  if site_used + p_units > (lim ->> 'site_day')::int then
    return 'site_limit';
  end if;

  insert into private.usage_events (user_id, kind, units) values (uid, p_kind, p_units);
  return 'ok';
end;
$$;

revoke execute on function public.claim_usage(text, int) from public, anon;
grant execute on function public.claim_usage(text, int) to authenticated;
