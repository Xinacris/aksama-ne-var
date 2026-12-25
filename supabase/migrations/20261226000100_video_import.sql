-- Recipe from video (Round 3.8): switches, shared recipe cache, ad credits, subscriptions, AI cost.
-- Additive only. Run inside one transaction (psql -1).
--
-- Who can do what:
--   anon / authenticated : nothing here.
--   aksama_import        : the web server's own role. It can only call the functions below; it can't read or
--                          write a table, here or anywhere else.
--   the app owner        : reads and changes import_settings, and gets totals from import_report().
--
-- `account` is the SHA-256 of a random number an installation made up. No name, email, household or user id.

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'aksama_import') then create role aksama_import nologin noinherit; end if;
end $$;
grant aksama_import to authenticator;
grant usage on schema aksama to aksama_import;

create table aksama.import_settings (
  id boolean primary key default true check (id),
  video_analysis boolean not null default false,
  rewarded_ads boolean not null default false,
  subscription boolean not null default false,
  monthly_video_limit integer not null default 100 check (monthly_video_limit between 0 and 10000),
  daily_ai_budget_usd numeric(8, 2) not null default 1 check (daily_ai_budget_usd between 0 and 1000),
  updated_at timestamptz not null default now()
);
insert into aksama.import_settings default values;
create trigger touch_import_settings before update on aksama.import_settings for each row execute function aksama.touch_updated_at();

-- The recipe of a public video. Nothing says who asked. `recipe` null = looked at, no recipe in it.
create table aksama.video_recipes (
  platform text not null check (platform in ('youtube', 'instagram', 'tiktok')),
  video_id text not null check (char_length(video_id) between 1 and 64),
  locale text not null check (locale in ('tr', 'en')),
  route text not null check (route in ('caption', 'video')),
  recipe jsonb check (pg_column_size(recipe) < 65536),
  created_at timestamptz not null default now(),
  primary key (platform, video_id, locale)
);

-- One paid use: a credit or a subscription, reserved before the AI call. `request_hash` mixes in a random
-- number only the phone knows, so the row can't be traced to a video.
create table aksama.import_requests (
  request_hash text primary key check (request_hash ~ '^[0-9a-f]{64}$'),
  account text not null check (account ~ '^[0-9a-f]{64}$'),
  source text not null check (source in ('credit', 'subscription')),
  video boolean not null default false,
  state text not null default 'reserved' check (state in ('reserved', 'committed')),
  estimate_usd numeric(12, 6) not null default 0,
  reserved_at timestamptz not null default now()
);
create index import_requests_account_idx on aksama.import_requests (account, reserved_at);
create index import_requests_open_idx on aksama.import_requests (reserved_at) where state = 'reserved';

-- One completed ad = one row = one credit. `request_hash` set = reserved or spent.
create table aksama.ad_rewards (
  transaction_id text primary key check (char_length(transaction_id) between 1 and 200),
  account text not null check (account ~ '^[0-9a-f]{64}$'),
  request_hash text references aksama.import_requests (request_hash) on delete set null,
  created_at timestamptz not null default now()
);
create index ad_rewards_account_idx on aksama.ad_rewards (account, created_at);
create index ad_rewards_request_idx on aksama.ad_rewards (request_hash);

create table aksama.import_subscriptions (
  account text primary key check (account ~ '^[0-9a-f]{64}$'),
  period_start timestamptz not null,
  expires_at timestamptz not null,
  -- Videos already used this period under another account (subscription moved to a new phone).
  carried integer not null default 0,
  sandbox boolean not null default false,
  event_at timestamptz not null
);
create index import_subscriptions_expiry_idx on aksama.import_subscriptions (expires_at);

create table aksama.purchase_events (
  id text primary key check (char_length(id) between 1 and 200),
  created_at timestamptz not null default now()
);

create table aksama.ai_usage (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('caption', 'video', 'translate', 'draft')),
  model text not null check (char_length(model) <= 80),
  input_tokens integer not null default 0,
  audio_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cost_usd numeric(12, 6) not null default 0
);
create index ai_usage_created_idx on aksama.ai_usage (created_at);

create table aksama.import_stats (
  day date not null,
  name text not null check (name ~ '^[a-z_]{1,40}$'),
  n integer not null default 0,
  primary key (day, name)
);

alter table aksama.ledger_entries add column category text check (category in ('ads', 'subscription'));

-- ───────────────────────── functions ─────────────────────────

-- Days and months are the owner's: Turkey.
create function aksama.import_today() returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'Europe/Istanbul')::date;
$$;

create function aksama.import_count(p_name text) returns void language sql security definer set search_path = '' as $$
  insert into aksama.import_stats (day, name, n) values (aksama.import_today(), p_name, 1)
  on conflict (day, name) do update set n = aksama.import_stats.n + 1;
$$;

create function aksama.import_options()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('videoAnalysis', s.video_analysis, 'rewardedAds', s.rewarded_ads, 'subscription', s.subscription) from aksama.import_settings s;
$$;

-- Spent today plus what is running right now.
create function aksama.import_spent_today(p_except text) returns numeric language sql stable security definer set search_path = '' as $$
  select coalesce((select sum(u.cost_usd) from aksama.ai_usage u where u.created_at >= (aksama.import_today()::timestamp at time zone 'Europe/Istanbul')), 0)
       + coalesce((select sum(r.estimate_usd) from aksama.import_requests r where r.state = 'reserved' and r.reserved_at > now() - interval '5 minutes' and r.request_hash is distinct from p_except), 0);
$$;

create function aksama.import_videos_used(p_account text, p_except text) returns integer language sql stable security definer set search_path = '' as $$
  select coalesce((select s.carried from aksama.import_subscriptions s where s.account = p_account), 0) + (
    select count(*)::integer from aksama.import_requests r join aksama.import_subscriptions s on s.account = r.account
    where r.account = p_account and r.source = 'subscription' and r.video and r.reserved_at >= s.period_start and r.request_hash is distinct from p_except
      and (r.state = 'committed' or r.reserved_at > now() - interval '5 minutes'));
$$;

create function aksama.import_status(p_account text, p_estimate numeric)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'credits', (select count(*) from aksama.ad_rewards a left join aksama.import_requests r on r.request_hash = a.request_hash
                where a.account = p_account and (r.request_hash is null or (r.state = 'reserved' and r.reserved_at <= now() - interval '5 minutes'))),
    'subscribed', exists (select 1 from aksama.import_subscriptions s where s.account = p_account and s.expires_at > now()),
    'videosLeft', greatest(0, c.monthly_video_limit - aksama.import_videos_used(p_account, null)),
    'videoLimit', c.monthly_video_limit,
    'budgetOpen', aksama.import_spent_today(null) + p_estimate <= c.daily_ai_budget_usd)
  from aksama.import_settings c;
$$;

-- The one entitlement check. Before any AI: (account, request, false, 0). Before a video, for the same request: (…, true, estimate).
--   credit | subscription : reserved, go on        none   : neither a credit nor a subscription
--   done  : this request was already delivered     limit  : the subscription's videos are used up and there is no credit
--   busy  : the same request is running            budget : today's AI budget is used up
create function aksama.import_reserve(p_account text, p_request text, p_video boolean, p_estimate numeric)
returns text language plpgsql security definer set search_path = '' as $$
declare cfg aksama.import_settings; r aksama.import_requests; subscribed boolean; credit text;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_account, 1));
  -- Videos also share the day's budget, so they are let through one at a time.
  if p_video then perform pg_advisory_xact_lock(720380001); end if;
  select * into cfg from aksama.import_settings;
  -- A server that died in the middle gives everything back.
  delete from aksama.import_requests q where q.account = p_account and q.state = 'reserved' and q.reserved_at <= now() - interval '5 minutes';

  select * into r from aksama.import_requests q where q.request_hash = p_request;
  if found and r.state = 'committed' then return 'done'; end if;
  if found and not p_video then return 'busy'; end if;

  if p_video then
    if r.request_hash is null then return 'none'; end if;
    if aksama.import_spent_today(p_request) + p_estimate > cfg.daily_ai_budget_usd then return 'budget'; end if;
    if r.source = 'subscription' and aksama.import_videos_used(p_account, p_request) >= cfg.monthly_video_limit then
      select a.transaction_id into credit from aksama.ad_rewards a where a.account = p_account and a.request_hash is null order by a.created_at limit 1 for update;
      if credit is null then return 'limit'; end if;
      update aksama.ad_rewards set request_hash = p_request where transaction_id = credit;
      r.source := 'credit';
    end if;
    update aksama.import_requests set source = r.source, video = true, estimate_usd = p_estimate where request_hash = p_request;
    perform aksama.import_count('video_started');
    return r.source;
  end if;

  subscribed := exists (select 1 from aksama.import_subscriptions s where s.account = p_account and s.expires_at > now());
  if not subscribed then
    select a.transaction_id into credit from aksama.ad_rewards a where a.account = p_account and a.request_hash is null order by a.created_at limit 1 for update;
    if credit is null then return 'none'; end if;
  end if;
  insert into aksama.import_requests (request_hash, account, source) values (p_request, p_account, case when subscribed then 'subscription' else 'credit' end);
  if credit is not null then update aksama.ad_rewards set request_hash = p_request where transaction_id = credit; end if;
  return case when subscribed then 'subscription' else 'credit' end;
end $$;

-- Delivered: the credit is spent (a video counts against the subscription). Not delivered: everything goes back.
create function aksama.import_finish(p_request text, p_route text, p_reason text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare ok boolean;
begin
  if p_route is not null then
    update aksama.import_requests set state = 'committed', video = (p_route = 'video'), estimate_usd = 0 where request_hash = p_request and state = 'reserved';
    ok := found;
    perform aksama.import_count('route_' || p_route);
  else
    delete from aksama.import_requests where request_hash = p_request and state = 'reserved';
    ok := found;
    if p_reason is not null then perform aksama.import_count('failed_' || p_reason); end if;
  end if;
  return ok;
end $$;

create function aksama.grant_ad_credit(p_transaction text, p_account text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  insert into aksama.ad_rewards (transaction_id, account) values (p_transaction, p_account) on conflict (transaction_id) do nothing;
  if not found then return false; end if;
  perform aksama.import_count('ads_completed');
  return true;
end $$;

-- A verified store event. The same event twice, or an older one arriving late, changes nothing.
create function aksama.apply_purchase_event(p_id text, p_at timestamptz, p_account text, p_period_start timestamptz, p_expires_at timestamptz, p_sandbox boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  insert into aksama.purchase_events (id) values (p_id) on conflict (id) do nothing;
  if not found then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_account, 1));
  insert into aksama.import_subscriptions as s (account, period_start, expires_at, sandbox, event_at)
  values (p_account, coalesce(p_period_start, p_at), p_expires_at, p_sandbox, p_at)
  on conflict (account) do update set
    carried = case when p_period_start > s.period_start then 0 else s.carried end,
    period_start = coalesce(p_period_start, s.period_start), expires_at = p_expires_at, sandbox = p_sandbox, event_at = p_at
  where s.event_at <= p_at;
  return found;
end $$;

-- Restored on another phone: the subscription moves, with the videos already used this period.
create function aksama.transfer_purchase(p_id text, p_at timestamptz, p_from text[], p_to text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare old aksama.import_subscriptions; used integer;
begin
  insert into aksama.purchase_events (id) values (p_id) on conflict (id) do nothing;
  if not found then return false; end if;
  select * into old from aksama.import_subscriptions s where s.account = any (p_from) and s.account <> p_to order by s.expires_at desc limit 1 for update;
  if not found then return false; end if;
  used := aksama.import_videos_used(old.account, null);
  insert into aksama.import_subscriptions as s (account, period_start, expires_at, carried, sandbox, event_at)
  values (p_to, old.period_start, old.expires_at, used, old.sandbox, p_at)
  on conflict (account) do update set period_start = excluded.period_start, expires_at = excluded.expires_at, sandbox = excluded.sandbox, event_at = excluded.event_at,
    -- What this phone used in the period is counted from its own rows.
    carried = greatest(0, excluded.carried - (select count(*)::integer from aksama.import_requests r where r.account = p_to and r.source = 'subscription' and r.video and r.state = 'committed' and r.reserved_at >= excluded.period_start));
  update aksama.import_subscriptions set expires_at = least(expires_at, p_at), event_at = p_at where account = old.account;
  return true;
end $$;

create function aksama.record_ai_usage(p_kind text, p_model text, p_input integer, p_audio integer, p_output integer, p_cost numeric)
returns void language sql security definer set search_path = '' as $$
  insert into aksama.ai_usage (kind, model, input_tokens, audio_tokens, output_tokens, cost_usd) values (p_kind, left(p_model, 80), p_input, p_audio, p_output, p_cost);
$$;

create function aksama.video_recipe_get(p_platform text, p_video text, p_locale text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('route', v.route, 'recipe', v.recipe) from aksama.video_recipes v
  where v.platform = p_platform and v.video_id = p_video and v.locale = p_locale
    -- "No recipe in it" is looked at again after a month: descriptions get edited.
    and (v.recipe is not null or v.created_at > now() - interval '30 days');
$$;

create function aksama.video_recipe_put(p_platform text, p_video text, p_locale text, p_route text, p_recipe jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into aksama.video_recipes as v (platform, video_id, locale, route, recipe) values (p_platform, p_video, p_locale, p_route, p_recipe)
  on conflict (platform, video_id, locale) do update set route = excluded.route, recipe = excluded.recipe, created_at = now()
  where excluded.recipe is not null or v.recipe is null;
$$;

-- Totals for the owner. Never an account.
create function aksama.import_report()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not aksama.is_app_owner() then raise exception 'not the owner' using errcode = '42501'; end if;
  return jsonb_build_object(
    'activeSubscribers', (select count(*) from aksama.import_subscriptions where expires_at > now() and not sandbox),
    'testSubscribers', (select count(*) from aksama.import_subscriptions where expires_at > now() and sandbox),
    'spentToday', aksama.import_spent_today(null),
    'months', coalesce((select jsonb_agg(m order by m->>'month' desc) from (
      select jsonb_build_object('month', k.month,
        'stats', coalesce((select jsonb_object_agg(x.name, x.n) from (select name, sum(n) n from aksama.import_stats where to_char(day, 'YYYY-MM') = k.month group by name) x), '{}'),
        'aiCost', coalesce((select sum(cost_usd) from aksama.ai_usage where to_char(created_at at time zone 'Europe/Istanbul', 'YYYY-MM') = k.month), 0),
        'videoCost', coalesce((select sum(cost_usd) from aksama.ai_usage where kind = 'video' and to_char(created_at at time zone 'Europe/Istanbul', 'YYYY-MM') = k.month), 0)) m
      from (select to_char(day, 'YYYY-MM') as month from aksama.import_stats union select to_char(created_at at time zone 'Europe/Istanbul', 'YYYY-MM') from aksama.ai_usage) k) q), '[]'));
end $$;

-- ───────────────────────── grants + RLS ─────────────────────────
do $$ declare t text; begin
  foreach t in array array['import_settings', 'video_recipes', 'import_requests', 'ad_rewards', 'import_subscriptions', 'purchase_events', 'ai_usage', 'import_stats'] loop
    execute format('alter table aksama.%I enable row level security', t);
    execute format('revoke all on aksama.%I from public, anon, authenticated', t);
    execute format('grant all on aksama.%I to service_role', t);
  end loop;
end $$;
grant select, update (video_analysis, rewarded_ads, subscription, monthly_video_limit, daily_ai_budget_usd) on aksama.import_settings to authenticated;
create policy settings_owner_read on aksama.import_settings for select to authenticated using ((select aksama.is_app_owner()));
create policy settings_owner_update on aksama.import_settings for update to authenticated using ((select aksama.is_app_owner())) with check ((select aksama.is_app_owner()));

revoke execute on function aksama.import_today(), aksama.import_count(text), aksama.import_options(), aksama.import_spent_today(text), aksama.import_videos_used(text, text),
  aksama.import_status(text, numeric), aksama.import_reserve(text, text, boolean, numeric), aksama.import_finish(text, text, text), aksama.grant_ad_credit(text, text),
  aksama.apply_purchase_event(text, timestamptz, text, timestamptz, timestamptz, boolean), aksama.transfer_purchase(text, timestamptz, text[], text),
  aksama.record_ai_usage(text, text, integer, integer, integer, numeric), aksama.video_recipe_get(text, text, text), aksama.video_recipe_put(text, text, text, text, jsonb),
  aksama.import_report() from public, anon, authenticated;
grant execute on function aksama.import_options(), aksama.import_status(text, numeric), aksama.import_reserve(text, text, boolean, numeric), aksama.import_finish(text, text, text),
  aksama.grant_ad_credit(text, text), aksama.apply_purchase_event(text, timestamptz, text, timestamptz, timestamptz, boolean), aksama.transfer_purchase(text, timestamptz, text[], text),
  aksama.record_ai_usage(text, text, integer, integer, integer, numeric), aksama.video_recipe_get(text, text, text), aksama.video_recipe_put(text, text, text, text, jsonb)
  to aksama_import, service_role;
grant execute on function aksama.import_report() to authenticated, service_role;
