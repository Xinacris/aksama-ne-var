-- RLS scenario test for the aksama schema. Runs in one transaction and rolls back.
-- Run as postgres: psql -U postgres -At -f supabase/tests/rls_scenarios.sql  (every line must say PASS)
\set ON_ERROR_STOP 1
begin;
-- three users: a & b share household H1 (b joins by code), c is alone in H2
insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-00000000000a','a@t'),('00000000-0000-0000-0000-00000000000b','b@t'),('00000000-0000-0000-0000-00000000000c','c@t');
create temp table res(t text, ok boolean) on commit drop;
grant all on res to authenticated, anon;
create or replace function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub',uid,'role','authenticated')::text, true);
  set local role authenticated;
end $$;
create or replace function pg_temp.expect_fail(label text, q text) returns void language plpgsql as $$
begin
  begin execute q; insert into res values (label, false);
  exception when others then insert into res values (label || ' (' || sqlerrm || ')', true); end;
end $$;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into aksama.profiles (id,name,avatar_initial) values ('00000000-0000-0000-0000-00000000000a','Ali','A');
insert into aksama.households (id,name,invite_code,created_by) values ('11111111-1111-1111-1111-111111111111','Ev','abcd-ef','00000000-0000-0000-0000-00000000000a');
insert into aksama.household_members (household_id,user_id,role,color,created_by) values ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000a','owner','#55612A','00000000-0000-0000-0000-00000000000a');
insert into aksama.recipes (id,household_id,visibility,name,course,prep_minutes,cook_minutes,servings,created_by) values
 ('r-priv','11111111-1111-1111-1111-111111111111','private','Gizli','ana',1,1,1,'00000000-0000-0000-0000-00000000000a'),
 ('r-home','11111111-1111-1111-1111-111111111111','household','Ev','ana',1,1,1,'00000000-0000-0000-0000-00000000000a'),
 ('r-pub' ,'11111111-1111-1111-1111-111111111111','public','Herkes','ana',1,1,1,'00000000-0000-0000-0000-00000000000a');
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
insert into aksama.profiles (id,name,avatar_initial) values ('00000000-0000-0000-0000-00000000000c','Cem','C');
select pg_temp.expect_fail('c cannot add self to H1 directly', $q$insert into aksama.household_members (household_id,user_id,role,color,created_by) values ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000c','owner','#000','00000000-0000-0000-0000-00000000000c')$q$);
insert into res select 'c sees only public recipe', (select array_agg(id order by id) from aksama.recipes) = array['r-pub'];
select pg_temp.expect_fail('c cannot edit a public recipe', $q$do $d$ begin update aksama.recipes set name='hack' where id='r-pub'; if not found then raise exception 'no rows'; end if; end $d$$q$);
insert into res select 'c cannot see H1', not exists (select 1 from aksama.households);
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
insert into aksama.profiles (id,name,avatar_initial) values ('00000000-0000-0000-0000-00000000000b','Banu','B');
insert into res select 'b joins H1 by invite code', aksama.join_household('ABCD-EF') = '11111111-1111-1111-1111-111111111111';
insert into res select 'b sees household + public, not private', (select array_agg(id order by id) from aksama.recipes) = array['r-home','r-pub'];
update aksama.recipes set name='Ev 2' where id='r-home';
insert into res select 'b can edit household recipe', (select name from aksama.recipes where id='r-home')='Ev 2';
select pg_temp.expect_fail('b cannot edit a\''s public recipe', $q$do $d$ begin update aksama.recipes set name='x' where id='r-pub'; if not found then raise exception 'no rows'; end if; end $d$$q$);
select pg_temp.expect_fail('b cannot take over created_by', $q$update aksama.recipes set created_by='00000000-0000-0000-0000-00000000000b' where id='r-home'$q$);
insert into res select 'b sees a''s profile', exists (select 1 from aksama.profiles where name='Ali');
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect_fail('third member blocked (household_full)', $q$select aksama.join_household('abcd-ef')$q$);
reset role;

-- swipes: a likes, b likes -> match created, a can't see b's swipe
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into aksama.swipes (household_id,user_id,recipe_id,date,slot,decision,created_by) values ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000a','r-home','2026-11-20','ana','like','00000000-0000-0000-0000-00000000000a');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
insert into aksama.swipes (household_id,user_id,recipe_id,date,slot,decision,created_by) values ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000b','r-home','2026-11-20','ana','like','00000000-0000-0000-0000-00000000000b');
insert into res select 'match created when both like', exists (select 1 from aksama.matches where recipe_id='r-home');
insert into res select 'b sees only own swipe', (select count(*) from aksama.swipes) = 1;
reset role;

-- storage policies
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
insert into res select 'c can read public recipe image path', aksama.recipe_readable('r-pub');
insert into res select 'c cannot read private image path', not aksama.recipe_readable('r-priv');
insert into res select 'c cannot upload to r-pub', not aksama.recipe_editable('r-pub');
reset role;
set local role anon;
insert into res select 'anon sees only public recipe', (select array_agg(id order by id) from aksama.recipes) = array['r-pub'];
reset role;

select case when ok then 'PASS' else 'FAIL' end, t from res;
rollback;
