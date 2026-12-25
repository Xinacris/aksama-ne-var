-- Scenario test for "recipe from video". Runs in one transaction and rolls back.
-- Run as postgres: psql -U postgres -At -f supabase/tests/video_import_scenarios.sql  (every line must say PASS)
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1','owner@t'),('00000000-0000-0000-0000-0000000000a2','user@t');
insert into aksama.app_owners (user_id) values ('00000000-0000-0000-0000-0000000000a1');
create temp table res(n serial, t text, ok boolean) on commit drop;
grant all on res to authenticated, anon, aksama_import; grant usage on sequence res_n_seq to authenticated, anon, aksama_import;
create function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub',uid,'role','authenticated')::text, true);
  set local role authenticated;
end $$;
create function pg_temp.expect_fail(label text, q text) returns void language plpgsql as $$
begin
  begin execute q; insert into res(t,ok) values (label, false);
  exception when insufficient_privilege then insert into res(t,ok) values (label, true); end;
end $$;
\set A '\'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\''
\set R1 '\'1111111111111111111111111111111111111111111111111111111111111111\''
\set R2 '\'2222222222222222222222222222222222222222222222222222222222222222\''

insert into res(t,ok) select 'all switches start off', not video_analysis and not rewarded_ads and not subscription and monthly_video_limit = 100 and daily_ai_budget_usd = 1 from aksama.import_settings;

-- the public key
set local role anon;
select pg_temp.expect_fail('anon cannot give itself a credit', $q$select aksama.grant_ad_credit('x', repeat('a',64))$q$);
select pg_temp.expect_fail('anon cannot subscribe itself', $q$select aksama.apply_purchase_event('x', now(), repeat('a',64), now(), now() + interval '1 year', false)$q$);
select pg_temp.expect_fail('anon cannot read '||t, format('select 1 from aksama.%I', t)) from unnest(array['import_settings','video_recipes','import_requests','ad_rewards','import_subscriptions','purchase_events','ai_usage','import_stats']) t;
reset role;

-- a normal signed-in user
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
insert into res(t,ok) select 'user sees no settings', count(*)=0 from aksama.import_settings;
with u as (update aksama.import_settings set rewarded_ads = true returning 1) insert into res(t,ok) select 'user cannot change a switch', count(*)=0 from u;
select pg_temp.expect_fail('user cannot read the totals', 'select aksama.import_report()');
reset role;

-- the server's role
set local role aksama_import;
insert into res(t,ok) select 'a callback gives a credit', aksama.grant_ad_credit('scenario-1', :A);
insert into res(t,ok) select 'the same callback gives nothing', not aksama.grant_ad_credit('scenario-1', :A);
insert into res(t,ok) select 'one credit, first request', aksama.import_reserve(:A, :R1, false, 0) = 'credit';
insert into res(t,ok) select 'one credit, second request', aksama.import_reserve(:A, :R2, false, 0) = 'none';
insert into res(t,ok) select 'failed: closed', aksama.import_finish(:R1, null, 'error');
-- A statement of its own: import_status reads the state from before its statement began.
insert into res(t,ok) select 'failed: the credit is back', (aksama.import_status(:A, 0)->>'credits')::int = 1;
insert into res(t,ok) select 'the credit works again', aksama.import_reserve(:A, :R2, false, 0) = 'credit';
insert into res(t,ok) select 'delivered: closed', aksama.import_finish(:R2, 'caption', null);
insert into res(t,ok) select 'delivered: the credit is spent', (aksama.import_status(:A, 0)->>'credits')::int = 0;
insert into res(t,ok) select 'the same request again is free', aksama.import_reserve(:A, :R2, false, 0) = 'done';
select pg_temp.expect_fail('the server role reads no table: '||t, format('select 1 from aksama.%I', t)) from unnest(array['ad_rewards','import_settings','profiles','recipes','ledger_entries','app_owners']) t;
reset role;

-- the owner
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
with u as (update aksama.import_settings set rewarded_ads = true returning 1) insert into res(t,ok) select 'the owner changes a switch', count(*)=1 from u;
insert into res(t,ok) select 'the totals name no account', aksama.import_report()::text !~ '[0-9a-f]{64}';
reset role;
select case when ok then 'PASS ' else 'FAIL ' end || t from res order by n;
rollback;
