-- Owner admin panel (Round 3.7): income/expense ledger, consented recipe suggestions, catalog additions.
-- Additive only. Run inside one transaction (psql -1).
--
-- Who can do what (grants + RLS below):
--   anon          : nothing on the tables; may call submit_suggestion, withdraw_suggestions, published_catalog.
--   authenticated : same as anon, plus is_app_owner(). A signed-in person who is not the owner sees no row.
--   the app owner : reads and writes the three tables through RLS, with their own sign-in.
--   app_owners    : written only by service_role (scripts/create-owner.mjs).

create table aksama.app_owners (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create function aksama.is_app_owner()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from aksama.app_owners o where o.user_id = (select auth.uid()));
$$;

-- ───────────────────────── ledger ─────────────────────────
-- Amounts are positive; the type says the direction. Currencies are never added together.
create table aksama.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  platform text not null check (platform in ('ios', 'android', 'web')),
  item text not null check (char_length(item) between 1 and 200),
  type text not null check (type in ('sale', 'refund', 'store_fee', 'expense')),
  gross numeric(14, 2) not null check (gross >= 0),
  net numeric(14, 2) not null check (net >= 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  source text not null default 'manual' check (source in ('manual', 'csv', 'app_store', 'google_play')),
  -- A row's own key in its source, so importing the same file twice adds nothing.
  external_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (source, external_id)
);
create index ledger_entries_date_idx on aksama.ledger_entries (date desc);

-- ───────────────────────── catalog additions ─────────────────────────
-- 'scheduled' needs no job: published_catalog() shows a row once publish_at has passed.
create table aksama.catalog_additions (
  id uuid primary key,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  recipe jsonb not null check (pg_column_size(recipe) < 65536),
  scaling jsonb,
  status text not null default 'draft' check (status in ('draft', 'scheduled', 'published')),
  publish_at timestamptz,
  source_url text check (source_url ~ '^https?://'),    -- owner only
  suggestion_hash text,                                 -- owner only
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status = 'draft' or publish_at is not null)
);
create index catalog_additions_publish_idx on aksama.catalog_additions (publish_at) where status <> 'draft';

-- ───────────────────────── suggestions ─────────────────────────
-- No name, email, household or user id. `token_hash` is the SHA-256 of a random number the
-- installation made up; it exists only so that installation can withdraw, and nobody can select it.
create table aksama.recipe_suggestions (
  id uuid primary key default gen_random_uuid(),
  content_hash text not null check (content_hash ~ '^[0-9a-f]{64}$'),
  token_hash text check (token_hash ~ '^[0-9a-f]{64}$'),
  recipe jsonb not null check (pg_column_size(recipe) < 32768),
  source_url text check (source_url ~ '^https?://'),
  status text not null default 'new' check (status in ('new', 'added', 'dismissed')),
  created_at timestamptz not null default now(),
  unique (token_hash, content_hash)
);
create index recipe_suggestions_hash_idx on aksama.recipe_suggestions (content_hash);
create index recipe_suggestions_created_idx on aksama.recipe_suggestions (created_at desc);

create function aksama.submit_suggestion(p_token_hash text, p_content_hash text, p_recipe jsonb, p_source_url text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_token_hash is null then return false; end if;
  -- Second guard behind the server's own rate limit.
  if (select count(*) from aksama.recipe_suggestions where token_hash = p_token_hash) >= 200
     or (select count(*) from aksama.recipe_suggestions where created_at > now() - interval '1 day') >= 2000 then
    return false;
  end if;
  insert into aksama.recipe_suggestions (token_hash, content_hash, recipe, source_url, status)
  values (p_token_hash, p_content_hash, p_recipe, p_source_url,
    -- An identical recipe the owner has already dealt with keeps that answer.
    coalesce((select s.status from aksama.recipe_suggestions s where s.content_hash = p_content_hash limit 1), 'new'))
  on conflict (token_hash, content_hash) do nothing;
  return true;
end $$;

-- Withdrawing removes everything not yet in the catalog, with the unpublished drafts made from it
-- (unless someone else suggested the same recipe), and cuts the link to the rest.
create function aksama.withdraw_suggestions(p_token_hash text)
returns integer language plpgsql security definer set search_path = '' as $$
declare gone text[]; n integer;
begin
  with d as (delete from aksama.recipe_suggestions where token_hash = p_token_hash and status <> 'added' returning content_hash)
  select coalesce(array_agg(content_hash), '{}'), count(*) into gone, n from d;
  delete from aksama.catalog_additions c where c.status = 'draft' and c.suggestion_hash = any (gone)
    and not exists (select 1 from aksama.recipe_suggestions s where s.content_hash = c.suggestion_hash);
  update aksama.recipe_suggestions set token_hash = null where token_hash = p_token_hash;
  return n;
end $$;

create function aksama.published_catalog()
returns table (recipe jsonb, scaling jsonb, publish_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.recipe, c.scaling, c.publish_at from aksama.catalog_additions c
  where c.status <> 'draft' and c.publish_at <= now()
  order by c.publish_at, c.slug;
$$;

create trigger touch_ledger_entries before update on aksama.ledger_entries for each row execute function aksama.touch_updated_at();
create trigger touch_catalog_additions before update on aksama.catalog_additions for each row execute function aksama.touch_updated_at();

-- ───────────────────────── grants + RLS ─────────────────────────
revoke all on aksama.app_owners, aksama.ledger_entries, aksama.catalog_additions, aksama.recipe_suggestions from public, anon, authenticated;
grant all on aksama.app_owners, aksama.ledger_entries, aksama.catalog_additions, aksama.recipe_suggestions to service_role;
grant select, insert, update, delete on aksama.ledger_entries, aksama.catalog_additions to authenticated;
-- Column grant: not even the owner's sign-in can read token_hash.
grant select (id, content_hash, recipe, source_url, status, created_at), update (status) on aksama.recipe_suggestions to authenticated;

revoke execute on function aksama.is_app_owner(), aksama.submit_suggestion(text, text, jsonb, text),
  aksama.withdraw_suggestions(text), aksama.published_catalog() from public;
grant execute on function aksama.is_app_owner() to authenticated, service_role;
grant execute on function aksama.submit_suggestion(text, text, jsonb, text), aksama.withdraw_suggestions(text),
  aksama.published_catalog() to anon, authenticated, service_role;

alter table aksama.app_owners enable row level security;
alter table aksama.ledger_entries enable row level security;
alter table aksama.catalog_additions enable row level security;
alter table aksama.recipe_suggestions enable row level security;

create policy ledger_owner on aksama.ledger_entries for all to authenticated
  using ((select aksama.is_app_owner())) with check ((select aksama.is_app_owner()));
create policy catalog_owner on aksama.catalog_additions for all to authenticated
  using ((select aksama.is_app_owner())) with check ((select aksama.is_app_owner()));
create policy suggestions_owner_read on aksama.recipe_suggestions for select to authenticated
  using ((select aksama.is_app_owner()));
create policy suggestions_owner_update on aksama.recipe_suggestions for update to authenticated
  using ((select aksama.is_app_owner())) with check ((select aksama.is_app_owner()));
