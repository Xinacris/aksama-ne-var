-- Akşama Ne Var? — first real migration (self-hosted Supabase, schema `aksama`).
--
-- Source: the Round 1–3.5 draft in supabase/schema.sql, moved into its own schema
-- (the same Supabase instance also hosts `adisyon`), plus:
--   * recipes.visibility (private / household / public) for recipe sharing
--   * a storage bucket for recipe images with policies that follow the recipe
--   * fixes to the draft: joining a household only via invite code (the draft let
--     anyone insert themselves into any household id), pinned search_path on every
--     function, owner/household ids on recipes cannot be rewritten.
--
-- What each key can do (enforced by grants + RLS below):
--   anon (no sign-in)  : read PUBLIC recipes (incl. built-ins) and their translations,
--                        read images of public recipes. Nothing else, no writes.
--   authenticated      : everything scoped to their own household (see policies).
--   service_role       : bypasses RLS (server only, never shipped to clients).

create schema if not exists aksama;
set local search_path = aksama, extensions, public;

-- ───────────────────────── enums ─────────────────────────
create type aksama.course as enum ('corba', 'ana', 'yaninda', 'salata', 'kahvalti', 'tatli');
create type aksama.menu_slot as enum ('corba', 'ana', 'yaninda', 'salata', 'tatli');
create type aksama.shop_side as enum ('pazar', 'market');
create type aksama.plan_day_status as enum ('open', 'ate-out', 'cooked');
create type aksama.plan_source as enum ('match', 'favorite', 'manual', 'moved', 'leftover');
create type aksama.member_role as enum ('owner', 'member');
create type aksama.swipe_decision as enum ('like', 'pass');
create type aksama.match_status as enum ('open', 'placed', 'returned');
create type aksama.task_status as enum ('pending', 'done');
create type aksama.source_platform as enum ('instagram', 'youtube', 'tiktok', 'web');
create type aksama.leftover_policy as enum ('none', 'lunch', 'store');
create type aksama.leftover_choice as enum ('none', 'lunch', 'fridge', 'discard', 'eaten');
create type aksama.lunch_mode as enum ('yes', 'no', 'some');
create type aksama.cooking_phase as enum ('prep', 'steps', 'done');
create type aksama.import_provider as enum ('gemini', 'claude', 'web', 'rules');
-- Recipe sharing: private = only the author, household = members, public = everyone.
create type aksama.recipe_visibility as enum ('private', 'household', 'public');

-- ───────────────────────── people ─────────────────────────
create table aksama.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  avatar_initial text not null check (char_length(avatar_initial) between 1 and 2),
  onboarded boolean not null default false,
  locale text check (locale in ('tr', 'en')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table aksama.households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique check (invite_code ~ '^[a-z2-9]{4}-[a-z2-9]{2}$'),
  dinner_time time not null default '19:30',
  lunch_at_home aksama.lunch_mode not null default 'yes',
  lunch_days smallint[] not null default '{}' check (lunch_days <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  created_by uuid not null references aksama.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index households_created_by_idx on aksama.households (created_by);

create table aksama.household_members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references aksama.households (id) on delete cascade,
  user_id uuid not null references aksama.profiles (id) on delete cascade,
  role aksama.member_role not null default 'member',
  color text not null,
  created_by uuid not null references aksama.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id),
  unique (household_id, user_id)
);
create index household_members_household_id_idx on aksama.household_members (household_id);

-- Membership check used by RLS. SECURITY DEFINER avoids RLS recursion on household_members.
create function aksama.is_member(hid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from aksama.household_members m
    where m.household_id = hid and m.user_id = (select auth.uid())
  );
$$;

-- True for the user who created the household (lets the owner add their own first membership row).
create function aksama.is_household_creator(hid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from aksama.households h
    where h.id = hid and h.created_by = (select auth.uid())
  );
$$;

-- Max two members ("ikiniz"). Locks the household row so two concurrent joins can't both pass.
create function aksama.enforce_member_limit()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform 1 from aksama.households where id = new.household_id for update;
  if (select count(*) from aksama.household_members where household_id = new.household_id) >= 2 then
    raise exception 'household_full';
  end if;
  return new;
end $$;
create trigger household_member_limit before insert on aksama.household_members
  for each row execute function aksama.enforce_member_limit();

-- ───────────────────────── recipes ─────────────────────────
-- household_id null = built-in (seeded, public, no author).
create table aksama.recipes (
  id text primary key,
  household_id uuid references aksama.households (id) on delete cascade,
  visibility aksama.recipe_visibility not null default 'household',
  name text not null,
  short_name text,
  course aksama.course not null,
  prep_minutes int not null check (prep_minutes >= 0),
  cook_minutes int not null check (cook_minutes >= 0),
  wait_minutes int check (wait_minutes between 0 and 1440),
  time_note text,
  servings int not null check (servings >= 1),
  tags text[] not null default '{}',
  ingredients jsonb not null default '[]',
  prep_items jsonb not null default '[]',
  steps text[] not null default '{}',
  leftover_policy aksama.leftover_policy not null default 'none',
  leftover_days smallint not null default 2 check (leftover_days between 1 and 4),
  freezer_item text,
  source text,
  source_url text check (source_url ~ '^https?://'),
  source_author text,
  source_platform aksama.source_platform,
  source_thumbnail_url text,
  written_recipe_url text check (written_recipe_url ~ '^https?://'),
  image_path text,                              -- object name in the `recipe-images` bucket
  stub boolean not null default false,
  lang text not null default 'tr' check (lang in ('tr', 'en')),
  created_by uuid references aksama.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Built-ins: no household, no author, public. User recipes: household + author.
  constraint recipes_builtin_shape check (
    (household_id is null and created_by is null and visibility = 'public')
    or household_id is not null
  )
);
create index recipes_household_id_idx on aksama.recipes (household_id);
create index recipes_created_by_idx on aksama.recipes (created_by);
create index recipes_public_idx on aksama.recipes (course) where visibility = 'public';

-- Read rule, in one place so recipes, translations and images agree.
create function aksama.can_read_recipe(r aksama.recipes)
returns boolean language sql stable set search_path = ''
as $$
  select case r.visibility
    when 'public'    then true
    when 'household' then aksama.is_member(r.household_id)
    when 'private'   then r.created_by = (select auth.uid())
  end;
$$;

-- Edit rule: household recipes by any member; private and public ones only by their author.
create function aksama.can_edit_recipe(r aksama.recipes)
returns boolean language sql stable set search_path = ''
as $$
  select r.household_id is not null and case r.visibility
    when 'household' then aksama.is_member(r.household_id)
    else r.created_by = (select auth.uid()) and aksama.is_member(r.household_id)
  end;
$$;

-- Lookup by id for translations / storage (definer: callers may not see the row via RLS).
create function aksama.recipe_readable(rid text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce((select aksama.can_read_recipe(r) from aksama.recipes r where r.id = rid), false);
$$;
create function aksama.recipe_editable(rid text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce((select aksama.can_edit_recipe(r) from aksama.recipes r where r.id = rid), false);
$$;

-- Author and household are fixed after insert (stops a member taking over a recipe
-- by rewriting created_by, then publishing it as theirs).
create function aksama.recipes_guard()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if (select auth.role()) = 'service_role' then return new; end if;
  if new.created_by is distinct from old.created_by or new.household_id is distinct from old.household_id then
    raise exception 'recipe_owner_immutable';
  end if;
  return new;
end $$;
create trigger recipes_guard before update on aksama.recipes
  for each row execute function aksama.recipes_guard();

create table aksama.recipe_translations (
  recipe_id text not null references aksama.recipes (id) on delete cascade,
  locale text not null check (locale in ('tr', 'en')),
  name text not null,
  short_name text,
  time_note text,
  ingredients jsonb not null default '{}',
  notes jsonb not null default '{}',
  steps text[] not null default '{}',
  prep_items text[] not null default '{}',
  origin text not null default 'user' check (origin in ('seed', 'llm', 'user')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (recipe_id, locale)
);

create table aksama.favorites (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references aksama.households (id) on delete cascade,
  recipe_id text not null references aksama.recipes (id) on delete cascade,
  created_by uuid not null references aksama.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, recipe_id)
);
create index favorites_recipe_id_idx on aksama.favorites (recipe_id);

-- ───────────────────────── plan ─────────────────────────
create table aksama.plan_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references aksama.households (id) on delete cascade,
  date date not null,
  slot aksama.menu_slot not null,
  recipe_id text not null references aksama.recipes (id) on delete restrict,
  source aksama.plan_source not null default 'manual',
  leftover_from date,
  created_by uuid not null references aksama.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, date, slot),
  check (source <> 'leftover' or leftover_from is not null)
);
create index plan_items_household_date_idx on aksama.plan_items (household_id, date);
create index plan_items_recipe_id_idx on aksama.plan_items (recipe_id);

create table aksama.plan_days (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references aksama.households (id) on delete cascade,
  date date not null,
  status aksama.plan_day_status not null default 'open',
  approvals uuid[] not null default '{}',
  leftover_choice aksama.leftover_choice,
  leftover_choice_by uuid references aksama.profiles (id),
  returned_recipe_ids text[] not null default '{}',
  cooked_at timestamptz,
  created_by uuid not null references aksama.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, date)
);

create table aksama.cook_log (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references aksama.households (id) on delete cascade,
  recipe_id text not null references aksama.recipes (id) on delete cascade,
  date date not null,
  created_by uuid not null references aksama.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, recipe_id, date)
);
create index cook_log_household_recipe_date_idx on aksama.cook_log (household_id, recipe_id, date desc);
create index cook_log_recipe_id_idx on aksama.cook_log (recipe_id);

-- ───────────────────────── shopping ─────────────────────────
create table aksama.shopping_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references aksama.households (id) on delete cascade,
  name text not null,
  quantity numeric check (quantity > 0),
  unit text,
  side aksama.shop_side not null,
  aisle text not null,
  for_recipe_id text references aksama.recipes (id) on delete set null,
  created_by uuid not null references aksama.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index shopping_items_household_id_idx on aksama.shopping_items (household_id);

create table aksama.shopping_checks (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references aksama.households (id) on delete cascade,
  item_key text not null,
  checked_by uuid not null references aksama.profiles (id),
  created_by uuid not null references aksama.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, item_key)
);

-- status / checked_at: Round 3.5 pantry ("Az kaldı" + last check), local migration v11.
create table aksama.pantry_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references aksama.households (id) on delete cascade,
  name text not null,
  quantity numeric check (quantity > 0),
  unit text,
  status text not null default 'have' check (status in ('have', 'low')),
  checked_at timestamptz,
  created_by uuid not null references aksama.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index pantry_items_household_name_idx on aksama.pantry_items (household_id, name);

-- ───────────────────────── prep tasks ─────────────────────────
create table aksama.prep_tasks (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references aksama.households (id) on delete cascade,
  date date not null,
  recipe_id text not null references aksama.recipes (id) on delete cascade,
  label text not null,
  "offset" text not null check ("offset" ~ '^(night-before|morning|-[0-9]+min)$'),
  freezer boolean not null default false,
  due_at timestamptz not null,
  assignee_id uuid references aksama.profiles (id) on delete set null,
  status aksama.task_status not null default 'pending',
  done_by uuid references aksama.profiles (id) on delete set null,
  done_at timestamptz,
  created_by uuid not null references aksama.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, date, recipe_id, label)
);
create index prep_tasks_household_due_idx on aksama.prep_tasks (household_id, due_at);

-- ───────────────────────── swipes & matches ─────────────────────────
create table aksama.swipes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references aksama.households (id) on delete cascade,
  user_id uuid not null references aksama.profiles (id) on delete cascade,
  recipe_id text not null references aksama.recipes (id) on delete cascade,
  date date not null,
  slot aksama.menu_slot not null,
  decision aksama.swipe_decision not null,
  created_by uuid not null references aksama.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, user_id, recipe_id, date, slot)
);
create index swipes_user_id_idx on aksama.swipes (user_id);
create index swipes_card_idx on aksama.swipes (household_id, recipe_id, date, slot);

create table aksama.matches (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references aksama.households (id) on delete cascade,
  recipe_id text not null references aksama.recipes (id) on delete cascade,
  date date not null,
  slot aksama.menu_slot not null,
  status aksama.match_status not null default 'open',
  placed_date date,
  returned_from date,
  created_by uuid not null references aksama.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, recipe_id, date, slot)
);

-- ───────────────────────── activity ─────────────────────────
create table aksama.activity (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references aksama.households (id) on delete cascade,
  actor_id uuid not null references aksama.profiles (id) on delete cascade,
  type text not null,
  data jsonb not null default '{}',
  created_by uuid not null references aksama.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index activity_household_created_idx on aksama.activity (household_id, created_at desc);

-- Pantry reminder answers (Round 3.5, local migration v11).
create table aksama.pantry_answers (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references aksama.households (id) on delete cascade,
  key text not null check (key ~ '^(week|day):\d{4}-\d{2}-\d{2}$'),  -- "week:2026-10-12" / "day:2026-10-14"
  answered_at timestamptz not null default now(),
  created_by uuid not null references aksama.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, key)
);

-- ───────────────────────── recipe import ─────────────────────────
create table aksama.import_log (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references aksama.households (id) on delete cascade,
  platform aksama.source_platform,
  provider aksama.import_provider not null,
  created_by uuid not null references aksama.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index import_log_household_created_idx on aksama.import_log (household_id, created_at desc);

-- ───────────────────────── cooking mode ─────────────────────────
create table aksama.cooking_sessions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references aksama.households (id) on delete cascade,
  key text not null,
  user_id uuid not null references aksama.profiles (id),
  recipe_ids text[] not null default '{}',
  phase aksama.cooking_phase not null default 'prep',
  dish_index smallint not null default 0 check (dish_index >= 0),
  positions jsonb not null default '{}',
  checked text[] not null default '{}',
  timers jsonb not null default '[]',
  finished_at timestamptz,
  created_by uuid not null references aksama.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index cooking_sessions_open on aksama.cooking_sessions (household_id, key) where finished_at is null;

-- ───────────────────────── updated_at ─────────────────────────
create function aksama.touch_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles','households','household_members','recipes','recipe_translations','favorites',
    'plan_items','plan_days','cook_log','shopping_items','shopping_checks','pantry_items','pantry_answers',
    'prep_tasks','swipes','matches','activity','import_log','cooking_sessions']
  loop
    execute format('create trigger touch_%1$s before update on aksama.%1$s for each row execute function aksama.touch_updated_at()', t);
  end loop;
end $$;

-- ───────────────────────── grants ─────────────────────────
-- A new schema starts closed; open exactly what the policies below expect.
revoke all on schema aksama from public;
grant usage on schema aksama to anon, authenticated, service_role;

grant select, insert, update, delete on all tables in schema aksama to authenticated;
grant all on all tables in schema aksama to service_role;
grant select on aksama.recipes, aksama.recipe_translations to anon;

revoke execute on all functions in schema aksama from public;
grant execute on all functions in schema aksama to authenticated, service_role;
-- anon needs the read helpers that its policies call.
grant execute on function aksama.can_read_recipe(aksama.recipes), aksama.recipe_readable(text),
  aksama.is_member(uuid) to anon;

alter default privileges in schema aksama revoke all on tables from public, anon;
alter default privileges in schema aksama revoke execute on functions from public, anon;

-- ───────────────────────── RLS ─────────────────────────
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'aksama' loop
    execute format('alter table aksama.%I enable row level security', t);
  end loop;
end $$;

-- Profiles: you, and the people you share a household with.
create policy profiles_select on aksama.profiles for select to authenticated
  using (id = (select auth.uid()) or exists (
    select 1 from aksama.household_members a join aksama.household_members b on a.household_id = b.household_id
    where a.user_id = (select auth.uid()) and b.user_id = profiles.id));
create policy profiles_insert on aksama.profiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy profiles_update on aksama.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Households: members read/update; anyone signed in may create one they own.
create policy households_select on aksama.households for select to authenticated
  using (aksama.is_member(id) or created_by = (select auth.uid()));
create policy households_insert on aksama.households for insert to authenticated
  with check (created_by = (select auth.uid()));
create policy households_update on aksama.households for update to authenticated
  using (aksama.is_member(id)) with check (aksama.is_member(id));

-- Members: read your household. The only direct insert is the creator adding themselves
-- as owner; everyone else joins through join_household(code) (the code is the capability).
create policy members_select on aksama.household_members for select to authenticated
  using (aksama.is_member(household_id));
create policy members_insert_owner on aksama.household_members for insert to authenticated
  with check (user_id = (select auth.uid()) and role = 'owner' and aksama.is_household_creator(household_id));
create policy members_update_self on aksama.household_members for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy members_delete_self on aksama.household_members for delete to authenticated
  using (user_id = (select auth.uid()));

-- Recipes: see can_read_recipe / can_edit_recipe.
create policy recipes_select_public on aksama.recipes for select to anon
  using (visibility = 'public');
create policy recipes_select on aksama.recipes for select to authenticated
  using (aksama.can_read_recipe(recipes));
create policy recipes_insert on aksama.recipes for insert to authenticated
  with check (created_by = (select auth.uid()) and household_id is not null and aksama.is_member(household_id));
create policy recipes_update on aksama.recipes for update to authenticated
  using (aksama.can_edit_recipe(recipes)) with check (aksama.can_edit_recipe(recipes));
create policy recipes_delete on aksama.recipes for delete to authenticated
  using (aksama.can_edit_recipe(recipes));

-- Translations follow their recipe.
create policy recipe_translations_select_public on aksama.recipe_translations for select to anon
  using (aksama.recipe_readable(recipe_id));
create policy recipe_translations_select on aksama.recipe_translations for select to authenticated
  using (aksama.recipe_readable(recipe_id));
create policy recipe_translations_write on aksama.recipe_translations for all to authenticated
  using (aksama.recipe_editable(recipe_id)) with check (aksama.recipe_editable(recipe_id));

-- Household tables: members read and write.
do $$
declare t text;
begin
  foreach t in array array['favorites','plan_items','plan_days','cook_log','shopping_items','shopping_checks',
    'pantry_items','pantry_answers','prep_tasks','matches','activity','import_log','cooking_sessions']
  loop
    execute format('create policy %1$s_member on aksama.%1$s for all to authenticated
      using (aksama.is_member(household_id)) with check (aksama.is_member(household_id))', t);
  end loop;
end $$;

-- Swipes: only your own rows, so the partner's choices stay hidden.
create policy swipes_own on aksama.swipes for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and aksama.is_member(household_id));

-- ───────────────────────── RPCs & triggers ─────────────────────────
-- Partner progress without exposing decisions.
create function aksama.swipe_progress(hid uuid, d date, s aksama.menu_slot, recipe_ids text[])
returns table (user_id uuid, swiped int)
language sql stable security definer set search_path = ''
as $$
  select sw.user_id, count(*)::int
  from aksama.swipes sw
  where aksama.is_member(hid) and sw.household_id = hid and sw.date = d and sw.slot = s
    and sw.recipe_id = any(recipe_ids)
  group by sw.user_id;
$$;

-- When every member liked the same card, create the match.
create function aksama.detect_match()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare members int; likes int;
begin
  if new.decision <> 'like' then return new; end if;
  select count(*) into members from aksama.household_members where household_id = new.household_id;
  select count(distinct user_id) into likes from aksama.swipes
    where household_id = new.household_id and recipe_id = new.recipe_id and date = new.date
      and slot = new.slot and decision = 'like';
  if likes >= members then
    insert into aksama.matches (household_id, recipe_id, date, slot, created_by)
    values (new.household_id, new.recipe_id, new.date, new.slot, new.user_id)
    on conflict (household_id, recipe_id, date, slot) do nothing;
  end if;
  return new;
end $$;
create trigger swipes_detect_match after insert or update on aksama.swipes
  for each row execute function aksama.detect_match();

-- Invite lookup + join, without exposing households to non-members.
create function aksama.lookup_invite(code text)
returns table (household_id uuid, owner_name text, member_count int, favorite_names text[])
language sql stable security definer set search_path = ''
as $$
  select h.id, p.name,
    (select count(*)::int from aksama.household_members m where m.household_id = h.id),
    array(select r.name from aksama.favorites f join aksama.recipes r on r.id = f.recipe_id where f.household_id = h.id)
  from aksama.households h join aksama.profiles p on p.id = h.created_by
  where h.invite_code = lower(code);
$$;

create function aksama.join_household(code text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare hid uuid; used text[];
begin
  if (select auth.uid()) is null then raise exception 'not_signed_in'; end if;
  select id into hid from aksama.households where invite_code = lower(code) for update;
  if hid is null then raise exception 'invite_missing'; end if;
  select array_agg(color) into used from aksama.household_members where household_id = hid;
  insert into aksama.household_members (household_id, user_id, role, color, created_by)
  values (hid, (select auth.uid()), 'member',
          case when '#55612A' = any(coalesce(used, '{}')) then '#9A5512' else '#55612A' end,
          (select auth.uid()));   -- enforce_member_limit raises household_full
  insert into aksama.activity (household_id, actor_id, type, created_by)
  values (hid, (select auth.uid()), 'household.joined', (select auth.uid()));
  return hid;
end $$;

revoke execute on function aksama.swipe_progress(uuid, date, aksama.menu_slot, text[]),
  aksama.lookup_invite(text), aksama.join_household(text) from public, anon;
grant execute on function aksama.swipe_progress(uuid, date, aksama.menu_slot, text[]),
  aksama.lookup_invite(text), aksama.join_household(text) to authenticated;
-- Trigger functions are not meant to be called over RPC.
revoke execute on function aksama.enforce_member_limit(), aksama.detect_match(),
  aksama.touch_updated_at(), aksama.recipes_guard() from authenticated, anon, public;

-- ───────────────────────── realtime ─────────────────────────
alter publication supabase_realtime add table
  aksama.plan_items, aksama.plan_days, aksama.shopping_items, aksama.shopping_checks, aksama.pantry_items,
  aksama.prep_tasks, aksama.matches, aksama.activity, aksama.favorites, aksama.household_members,
  aksama.cooking_sessions, aksama.households;

-- ───────────────────────── storage: recipe images ─────────────────────────
-- Object names: <recipe_id>/<file>. Read follows the recipe's visibility (public recipe
-- images are readable by anon); write/delete only by someone who may edit the recipe.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recipe-images', 'recipe-images', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "aksama recipe images read" on storage.objects for select to anon, authenticated
  using (bucket_id = 'recipe-images' and aksama.recipe_readable((storage.foldername(name))[1]));
create policy "aksama recipe images insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'recipe-images' and aksama.recipe_editable((storage.foldername(name))[1]));
create policy "aksama recipe images update" on storage.objects for update to authenticated
  using (bucket_id = 'recipe-images' and aksama.recipe_editable((storage.foldername(name))[1]))
  with check (bucket_id = 'recipe-images' and aksama.recipe_editable((storage.foldername(name))[1]));
create policy "aksama recipe images delete" on storage.objects for delete to authenticated
  using (bucket_id = 'recipe-images' and aksama.recipe_editable((storage.foldername(name))[1]));
