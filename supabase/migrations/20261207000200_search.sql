-- Search a circle's recipes by title, ingredient, tag or the person it came from.
-- SECURITY INVOKER: row level security still decides what the caller can see.
create or replace function public.search_circle_recipes(p_circle uuid, p_query text default null, p_tag text default null, p_credit text default null)
returns setof public.recipes
language sql stable security invoker set search_path = '' as $$
  select r.*
  from public.recipes r
  join public.recipe_circles rc on rc.recipe_id = r.id and rc.circle_id = p_circle
  where r.status = 'published'
    and (
      coalesce(btrim(p_query), '') = ''
      or r.search @@ websearch_to_tsquery('english', p_query)
      or r.title ilike '%' || p_query || '%'
      or r.credit_name ilike '%' || p_query || '%'
    )
    and (p_tag is null or p_tag = any (r.tags))
    and (p_credit is null or r.credit_name = p_credit)
  order by rc.added_at desc
  limit 200;
$$;

revoke execute on function public.search_circle_recipes(uuid, text, text, text) from public, anon;
grant execute on function public.search_circle_recipes(uuid, text, text, text) to authenticated;
