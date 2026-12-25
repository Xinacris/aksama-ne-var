-- RLS scenario test for the owner admin tables. Runs in one transaction and rolls back.
-- Run as postgres: psql -U postgres -At -f supabase/tests/admin_rls_scenarios.sql  (every line must say PASS)
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-0000000000a1','owner@t'),('00000000-0000-0000-0000-0000000000a2','user@t');
insert into aksama.app_owners (user_id) values ('00000000-0000-0000-0000-0000000000a1');
create temp table res(n serial, t text, ok boolean) on commit drop;
grant all on res to authenticated, anon; grant usage on sequence res_n_seq to authenticated, anon;
create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub',uid,'role','authenticated')::text, true);
  set local role authenticated;
end $$;
create function pg_temp.expect_fail(label text, q text) returns void language plpgsql as $$
begin
  begin execute q; insert into res(t,ok) values (label, false);
  exception when others then insert into res(t,ok) values (label, true); end;
end $$;
\set H1 '\'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\''
\set H2 '\'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb\''
\set T1 '\'1111111111111111111111111111111111111111111111111111111111111111\''
\set T2 '\'2222222222222222222222222222222222222222222222222222222222222222\''

-- the owner
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
insert into res(t,ok) select 'owner is recognised', aksama.is_app_owner();
insert into aksama.ledger_entries (date,platform,item,type,gross,net,currency) values ('2026-12-01','ios','Apple Developer','expense',99,99,'USD');
insert into aksama.catalog_additions (id,slug,recipe,status,publish_at,source_url) values
 (gen_random_uuid(),'t-out','{"slug":"t-out"}','published',now()-interval '1 day','https://example.com/secret'),
 (gen_random_uuid(),'t-later','{"slug":"t-later"}','scheduled',now()+interval '3 days',null),
 (gen_random_uuid(),'t-due','{"slug":"t-due"}','scheduled',now()-interval '1 minute',null),
 (gen_random_uuid(),'t-draft','{"slug":"t-draft"}','draft',null,null);
insert into res(t,ok) select 'owner reads the ledger', count(*)=1 from aksama.ledger_entries;
select pg_temp.expect_fail('owner cannot make another owner', $q$insert into aksama.app_owners values ('00000000-0000-0000-0000-0000000000a2')$q$);
reset role;

-- anonymous
set local role anon;
insert into res(t,ok) select 'anon can suggest', aksama.submit_suggestion(:T1,:H1,'{"name":"a"}',null);
insert into res(t,ok) select 'same recipe, other phone', aksama.submit_suggestion(:T2,:H1,'{"name":"a"}',null);
insert into res(t,ok) select 'second recipe', aksama.submit_suggestion(:T1,:H2,'{"name":"b"}','https://example.com/x');
insert into res(t,ok) select 'published + due only, no source url', (select string_agg(recipe->>'slug', ',' order by recipe->>'slug') from aksama.published_catalog()) = 't-due,t-out'
  and not exists (select 1 from aksama.published_catalog() p where to_jsonb(p)::text like '%secret%');
select pg_temp.expect_fail('anon cannot read '||t, format('select 1 from aksama.%I', t)) from unnest(array['app_owners','ledger_entries','catalog_additions','recipe_suggestions']) t;
select pg_temp.expect_fail('anon cannot write the ledger', $q$insert into aksama.ledger_entries (date,platform,item,type,gross,net,currency) values ('2026-12-01','ios','x','sale',1,1,'USD')$q$);
select pg_temp.expect_fail('anon cannot ask is_app_owner', 'select aksama.is_app_owner()');
reset role;

-- a normal signed-in user
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
insert into res(t,ok) select 'user is not the owner', not aksama.is_app_owner();
insert into res(t,ok) select 'user sees no ledger row', count(*)=0 from aksama.ledger_entries;
insert into res(t,ok) select 'user sees no catalog draft', count(*)=0 from aksama.catalog_additions;
insert into res(t,ok) select 'user sees no suggestion', count(id)=0 from aksama.recipe_suggestions;
select pg_temp.expect_fail('user cannot write the ledger', $q$insert into aksama.ledger_entries (date,platform,item,type,gross,net,currency) values ('2026-12-01','ios','x','sale',1,1,'USD')$q$);
select pg_temp.expect_fail('user cannot publish', $q$insert into aksama.catalog_additions (id,slug,recipe) values (gen_random_uuid(),'x','{}')$q$);
select pg_temp.expect_fail('user cannot become owner', $q$insert into aksama.app_owners values ('00000000-0000-0000-0000-0000000000a2')$q$);
reset role;

-- the owner and suggestions
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
insert into res(t,ok) select 'owner sees suggestions', count(id)=3 from aksama.recipe_suggestions;
select pg_temp.expect_fail('owner cannot read token_hash', 'select token_hash from aksama.recipe_suggestions');
select pg_temp.expect_fail('owner cannot change what was suggested', $q$update aksama.recipe_suggestions set recipe='{}'$q$);
update aksama.recipe_suggestions set status='added' where content_hash = :H1;
insert into aksama.catalog_additions (id,slug,recipe,suggestion_hash) values (gen_random_uuid(),'t-from-b','{"slug":"t-from-b"}',:H2);
reset role;

-- withdrawal
set local role anon;
insert into res(t,ok) select 'withdraw removes the one not added', aksama.withdraw_suggestions(:T1) = 1;
insert into res(t,ok) select 'a wrong token withdraws nothing', aksama.withdraw_suggestions(repeat('9',64)) = 0;
reset role;
insert into res(t,ok) select 'its unpublished draft goes too, the owner''s own draft stays', (select string_agg(slug, ',' order by slug) from aksama.catalog_additions where status='draft') = 't-draft';
insert into res(t,ok) select 'the added one stays, unlinked', (select count(*) from aksama.recipe_suggestions)=2 and not exists (select 1 from aksama.recipe_suggestions where token_hash = :T1);

select case when ok then 'PASS' else 'FAIL' end, t from res order by n;
rollback;
