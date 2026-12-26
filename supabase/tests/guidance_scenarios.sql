-- Round 3.9: guidance of added recipes. Run inside a transaction that is rolled back:
--   psql -v ON_ERROR_STOP=1 -f guidance_scenarios.sql
begin;
create temp table res(t text, ok boolean) on commit drop;
grant all on res to anon, authenticated;
insert into aksama.catalog_additions (id, slug, recipe, status, publish_at, guidance) values
  ('00000000-0000-4000-8000-00000000a001', 'g-out', '{"slug":"g-out"}', 'published', now() - interval '1 day', '{"hash":"out"}'),
  ('00000000-0000-4000-8000-00000000a002', 'g-draft', '{"slug":"g-draft"}', 'draft', null, '{"hash":"draft"}'),
  ('00000000-0000-4000-8000-00000000a003', 'g-later', '{"slug":"g-later"}', 'scheduled', now() + interval '1 day', '{"hash":"later"}'),
  ('00000000-0000-4000-8000-00000000a004', 'g-none', '{"slug":"g-none"}', 'published', now() - interval '1 day', null);
set local role anon;
insert into res select 'only guidance that is out', (select string_agg(guidance->>'hash', ',') from aksama.published_guidance() where id::text like '00000000-0000-4000-8000-00000000a00%') = 'out';
insert into res select 'recipes answer as before', (select count(*) from aksama.published_catalog() where recipe->>'slug' in ('g-out','g-none')) = 2;
do $$ begin perform guidance from aksama.catalog_additions; insert into res values ('anon cannot read the table', false); exception when insufficient_privilege then insert into res values ('anon cannot read the table', true); end $$;
reset role;
do $$ begin insert into aksama.catalog_additions (id, slug, recipe, guidance) values (gen_random_uuid(), 'g-bad', '{}', '[1]'); insert into res values ('only an object is stored', false); exception when check_violation then insert into res values ('only an object is stored', true); end $$;
select * from res;
rollback;
