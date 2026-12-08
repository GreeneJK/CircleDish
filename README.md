# Circle Dish

A private, invite-only home for a family's recipes and the stories behind them.

**Stack:** one Next.js 16 app (App Router, server actions, React 19, Tailwind 4) on Vercel, talking directly to its own
Supabase project (Auth, Postgres with row-level security, private Storage). "Snap a recipe card" uses a vision model
through the Vercel AI Gateway. Invite email goes through Resend. There is no separate API server.

## Run it locally

```bash
cp .env.example .env.local   # fill in the Supabase URL and publishable key
npm install
npm run dev                  # http://localhost:3000
```

Checks: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.

## Layout

```
src/app/                 routes (App Router)
  (app)/                 signed-in pages: circles, recipes, account
  recipes/[id]/cook      full-screen Cook mode (keeps the screen awake)
  recipes/[id]/print     one clean page per recipe, original card optional
  join/[token]           invite links
  api/scan-card          photo of a recipe card -> AI draft
  api/export             JSON export of your recipes (or a whole circle, for owners)
src/lib/                 Supabase clients, recipe parsing, email, AI transcription
src/proxy.ts             session refresh + sign-in gate (Next 16 "proxy", formerly middleware)
supabase/migrations/     database schema, RLS, storage policies
supabase/tests/          RLS isolation checks (run with psql; everything rolls back)
tests/                   unit tests (node --test)
```

## Data model and privacy rules

- **Circles** have an owner, admins and members. Creating a circle makes you its owner; an owner who leaves hands
  ownership to the longest-standing admin (or member).
- **Recipes** belong to their author and are *shared* (never copied) into circles via `recipe_circles`.
  Visibility is `shareable` (default), `private`, or `public`. Public is blocked by the database until
  `private.app_settings.public_recipes_enabled` is switched on. A published Shareable recipe can't go back to Private.
- Anyone may bring **their own** recipes into any circle they belong to; others' recipes only if they're Shareable.
- **Origin story, credit and the original card photo** travel with the recipe. **Comments, "Made it" notes, circle
  stories and circle photos** belong to one circle.
- **Leaving** a circle leaves your recipes in it. **Deleting your account** keeps your recipes (author cleared, name
  kept). Owners/admins can edit recipes whose author is gone from all of the recipe's circles.
- All policies call `SECURITY DEFINER` helpers in the `private` schema (`is_circle_member`, `can_view_recipe`, ...),
  which avoids the self-referencing policy that broke the 2025 schema.
- Photos live in the private `recipe-media` bucket under `<user id>/...` and are served with 1-hour signed URLs.

## Setup checklist (one-time)

1. **Supabase Auth > URL configuration:** set Site URL to the production URL and add
   `https://*-jimmyblazes-projects.vercel.app/**` and `http://localhost:3000/**` to the redirect allow list.
2. **Supabase Auth > SMTP:** once Resend is set up, use Resend SMTP with a circledish.com sender (the built-in sender
   is rate limited to a few emails an hour).
3. **Vercel env vars:** see `.env.example`. AI Gateway authenticates with OIDC on Vercel.
4. **Google sign-in (optional):** enable the Google provider in Supabase, then set `NEXT_PUBLIC_GOOGLE_SIGN_IN=true`.
5. **Domain:** circledish.com stays at Hostinger until launch; then point its DNS at Vercel.
