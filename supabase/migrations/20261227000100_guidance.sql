-- Round 3.9: hand-written guidance next to an added recipe. Additive: a nullable column and a new
-- function. published_catalog() stays as it is, so apps and servers of any age keep working.
-- The column is covered by the table's own row level security (catalog_owner) and grants.
begin;

alter table aksama.catalog_additions
  add column guidance jsonb check (guidance is null or (jsonb_typeof(guidance) = 'object' and pg_column_size(guidance) < 65536));

-- Only guidance of recipes that are out: never a draft's.
create function aksama.published_guidance()
returns table (id uuid, guidance jsonb)
language sql stable security definer set search_path = '' as $$
  select c.id, c.guidance from aksama.catalog_additions c
  where c.status <> 'draft' and c.publish_at <= now() and c.guidance is not null;
$$;
revoke all on function aksama.published_guidance() from public;
grant execute on function aksama.published_guidance() to anon, authenticated, service_role;

commit;
