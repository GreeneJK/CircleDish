# Abuse and cost protection

Two things on Circle Dish cost money per use: the recipe reader (Vercel AI Gateway) and
invite emails (Resend, whose free 100/day quota also carries everyone's sign-in links).

## Layers

| Layer | Where | What it stops |
| --- | --- | --- |
| DDoS mitigation | Vercel, always on | Floods; blocked traffic isn't billed |
| AI Gateway budget | Vercel dashboard, AI Gateway > Budgets | Hard dollar cap on reader spend, whatever else fails |
| Daily caps | `claim_usage()` in the database | Per user and site-wide reads and invite emails per rolling 24 hours |
| PDF page cap | `src/lib/pdf-pages.ts` | Long PDFs (more than 6 pages) that would cost dollars per read |
| Attack Challenge Mode | Vercel dashboard, Firewall | Emergency switch during an attack |

## Changing the caps (no deploy needed)

```sql
-- See the current limits
select value from private.app_settings where key = 'usage_limits';
-- Raise the per-user daily reads to 50
update private.app_settings set value = jsonb_set(value, '{scan,per_user_day}', '50') where key = 'usage_limits';
-- Usage in the last 24 hours
select kind, count(distinct user_id) users, sum(units) units from private.usage_events
where created_at > now() - interval '24 hours' group by kind;
```

## Test accounts (muse)

Accounts whose confirmed email matches a pattern in `usage_exempt_email_patterns`
(muse's `jimmyblazeagent+...@gmail.com` sign-ups by default), or whose id is in
`usage_exempt_users`, skip the caps and aren't counted:

```sql
update private.app_settings set value = value || '["<muse user uuid>"]'::jsonb where key = 'usage_exempt_users';
```

If Firewall rules or BotID are added later, add a custom Firewall rule first so muse keeps working:
**If** Request Header `x-muse-key` Equals `<long random secret>` **then** Bypass. Store the secret in
muse's settings and send it on every request. Keep the rule at the top of the list.
