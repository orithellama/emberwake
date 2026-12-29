-- Emberwake World 1 (100 players). Paste this entire file into the Supabase SQL
-- editor as postgres. This is the only file to install.
-- Leave emberwake OUT of the exposed Data API schemas. After the first install,
-- set the game password in a terminal with psql. See online/README.md step 1.
-- The SQL Editor cannot run psql commands. Re-running preserves data/passwords.
begin;

do $$
begin
  if not exists (select from pg_roles where rolname = 'emberwake_server') then
    create role emberwake_server login noinherit;
  end if;
end;
$$;

create schema if not exists emberwake;
revoke all on schema emberwake from public, anon, authenticated, service_role;
grant usage on schema emberwake to emberwake_server;

-- All worlds use the one terrain seed. Host leases and multiplayer state
-- belong to a particular world. Never change the seed under existing saves.
create table if not exists emberwake.settings (
  singleton boolean primary key default true check (singleton),
  seed integer not null
);
insert into emberwake.settings(seed) values (413) on conflict do nothing;

create table if not exists emberwake.worlds (
  id smallint primary key check (id between 1 and 10),
  capacity smallint not null default 100 check (capacity between 1 and 100),
  enabled boolean not null default true,
  host uuid,
  lease_until timestamptz,
  check ((host is null) = (lease_until is null))
);
-- Only provision World 1. Preserve operator choices and live leases on reruns.
insert into emberwake.worlds(id) values (1) on conflict (id) do nothing;
-- To add World 2 later, run the following separately and set EMBER_WORLDS=1,2.
-- insert into emberwake.worlds(id) values (2) on conflict (id) do update set enabled = true;

-- Never put a Supabase user ID, session token or email in a world snapshot.
create table if not exists emberwake.pilots (
  id text primary key default replace(gen_random_uuid()::text, '-', '')
    check (id ~ '^[0-9a-f]{32}$'),
  user_id uuid unique not null references auth.users(id) on delete cascade,
  name text not null check (name = btrim(name) and name ~ '^[A-Za-z0-9 ._-]{2,20}$')
);
create unique index if not exists pilots_unique_name on emberwake.pilots (lower(name));
alter table emberwake.pilots add column if not exists renamed boolean not null default false;

-- A friendship has two edges. Blocks stay private to the pilot who made them.
create table if not exists emberwake.links (
  source text not null references emberwake.pilots(id) on delete cascade,
  target text not null references emberwake.pilots(id) on delete cascade,
  kind text not null check (kind in ('request','friend','block')),
  primary key(source, target),
  check (source <> target)
);
create index if not exists links_incoming on emberwake.links(target);

-- A pilot can hold one active seat across the entire cluster. A short lease
-- makes the seat reusable even if a game server disappears without logging out.
create table if not exists emberwake.sessions (
  pilot_id text primary key references emberwake.pilots(id) on delete cascade,
  session_id uuid unique not null,
  world_id smallint not null references emberwake.worlds(id),
  seat smallint not null check (seat between 1 and 100),
  expires_at timestamptz not null,
  unique (world_id, seat)
);

-- A personal campaign travels with the account. It is never queried for ranks.
create table if not exists emberwake.campaigns (
  pilot_id text primary key references emberwake.pilots(id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now()
);
create table if not exists emberwake.snapshots (
  world_id smallint primary key references emberwake.worlds(id),
  state jsonb not null check (jsonb_typeof(state) = 'object'),
  updated_at timestamptz not null default now()
);
create table if not exists emberwake.scores (
  world_id smallint not null references emberwake.worlds(id),
  pilot_id text not null references emberwake.pilots(id) on delete cascade,
  xp bigint not null check (xp >= 0),
  wins integer not null check (wins >= 0),
  clears integer not null check (clears >= 0),
  depth integer not null check (depth >= 0),
  level integer not null check (level >= 1),
  primary key (world_id, pilot_id)
);
create index if not exists scores_by_pilot on emberwake.scores (pilot_id);

-- Role-specific policies plus restricted grants. Clients have no SQL path
-- to the private roster, saves, world claims, combat results or leaderboard.
do $$
declare
  t text;
begin
  foreach t in array array['settings','worlds','pilots','links','sessions','campaigns','snapshots','scores']
  loop
    execute format('alter table emberwake.%I enable row level security', t);
    execute format('revoke all on emberwake.%I from public, anon, authenticated, service_role', t);
    execute format('drop policy if exists server_only on emberwake.%I', t);
    execute format('create policy server_only on emberwake.%I to emberwake_server using (true) with check (true)', t);
    execute format('grant select on emberwake.%I to emberwake_server', t);
  end loop;
end;
$$;
grant update (host, lease_until) on emberwake.worlds to emberwake_server;
grant insert (user_id, name) on emberwake.pilots to emberwake_server;
grant update (name, renamed) on emberwake.pilots to emberwake_server;
grant insert, delete on emberwake.links to emberwake_server;
grant insert, update, delete on emberwake.sessions to emberwake_server;
grant insert, update on emberwake.campaigns, emberwake.snapshots, emberwake.scores to emberwake_server;

-- Read-only inspection in the SQL editor (PostgreSQL 15+). Nothing here
-- changes the save format or duplicates items into another set of tables.
-- Client saves can have missing keys or malformed types. Never try to cast
-- arbitrary text or a huge JSON number to an integer while browsing saves.
create or replace function emberwake.saved_count(v jsonb)
returns bigint language sql immutable strict parallel safe
set search_path = pg_catalog as $$
  select case when v::text ~ '^[0-9]{1,16}$' then v::bigint end
$$;
revoke all on function emberwake.saved_count(jsonb)
  from public, anon, authenticated, service_role, emberwake_server;

-- Owned counts include one reserved copy for each assigned gear slot.
-- Banked gear is separate and appears in campaign_inventory as gear:<id>.
create or replace view emberwake.campaign_gear with (security_invoker = true) as
select c.pilot_id, p.name, emberwake.saved_count(g.item->'id') as gear_id,
       emberwake.saved_count(g.item->'count') as owned, e.key as equipped_slot,
       emberwake.saved_count(g.item->'count') - (e.key is not null)::int as spares,
       c.updated_at
from emberwake.campaigns c join emberwake.pilots p on p.id = c.pilot_id
cross join lateral jsonb_array_elements(
  case when jsonb_typeof(c.data#>'{armory,owned}') = 'array' then c.data#>'{armory,owned}' end
) g(item)
left join lateral jsonb_each(
  case when jsonb_typeof(c.data#>'{armory,equipped}') = 'object' then c.data#>'{armory,equipped}' end
) e on e.value = g.item->'id'
where emberwake.saved_count(g.item->'count') > 0 and emberwake.saved_count(g.item->'id') is not null;

-- Item keys match the game and locker. Workshop passives and rare-drop
-- counters are excluded. Array-backed stacks use the game's zero-based IDs.
create or replace view emberwake.campaign_inventory with (security_invoker = true) as
select c.pilot_id, p.name, i.location, i.item, emberwake.saved_count(i.amount) as quantity, c.updated_at
from emberwake.campaigns c join emberwake.pilots p on p.id = c.pilot_id
cross join lateral (
  select s.location, a.key as item, a.value as amount
  from (values ('bag', c.data->'bag'), ('bank', c.data#>'{pack,locker}'),
               ('wallet', c.data->'money'), ('workshop', c.data->'workshop'),
               ('drops', c.data->'drops')) as s(location, contents)
  cross join lateral jsonb_each(case when jsonb_typeof(s.contents) = 'object' then s.contents end) a
  where (s.location <> 'drops' or a.key in ('resin', 'starheart', 'pearl'))
    and (s.location <> 'workshop' or a.key not in ('lining', 'rune', 'sentinel'))
  union all
  select s.location, s.prefix || (a.n - 1), a.value
  from (values ('stock', 'metal:', c.data#>'{armory,stock}'), ('fish', 'fish:', c.data#>'{fishing,held}'),
               ('meal', 'meal:', c.data#>'{fishing,meals}')) as s(location, prefix, contents)
  cross join lateral jsonb_array_elements(case when jsonb_typeof(s.contents) = 'array' then s.contents end)
    with ordinality a(value, n)
) i
where emberwake.saved_count(i.amount) > 0
union all
select pilot_id, name, 'bag', 'gear:' || gear_id, spares, updated_at
from emberwake.campaign_gear where spares > 0;

-- Skill XP is cumulative. Courier XP is a remainder and deliberately excluded.
create or replace view emberwake.campaign_skills with (security_invoker = true) as
select c.pilot_id, p.name, a.skill, a.xp,
       least(99, 1 + floor(sqrt(a.xp::numeric / 48)))::int as level, c.updated_at
from emberwake.campaigns c join emberwake.pilots p on p.id = c.pilot_id
cross join lateral (
  select case s.book || '.' || v.key
           when 'skill.wood' then 'woodcutting' when 'skill.ore' then 'mining'
           when 'skill.gather' then 'herbalism' when 'skill.fire' then 'firemaking'
           when 'skill.craft' then 'crafting' when 'mastery.sword' then 'swordsmanship'
           when 'mastery.gun' then 'archery' when 'mastery.staff' then 'magic'
           when 'fishing.xp' then 'fishing' else v.key end as skill,
         emberwake.saved_count(v.value) as xp
  from (values ('skill'), ('mastery'), ('professions'), ('fishing')) as s(book)
  cross join lateral jsonb_each(case when jsonb_typeof(c.data->s.book) = 'object' then c.data->s.book end) v
  where s.book <> 'fishing' or v.key in ('xp', 'cooking')
) a
where a.xp is not null;

-- Main journey, accepted guild quests and started order/court quests.
-- The journey step and the two array-backed quest IDs are zero-based.
create or replace view emberwake.campaign_quests with (security_invoker = true) as
select c.pilot_id, p.name, q.quest_type, q.quest_id, q.step, q.progress, q.details, c.updated_at
from emberwake.campaigns c join emberwake.pilots p on p.id = c.pilot_id
cross join lateral (
  select 'journey' as quest_type, 'main' as quest_id,
         emberwake.saved_count(c.data#>'{journey,step}') as step,
         emberwake.saved_count(c.data#>'{journey,count}') as progress,
         jsonb_build_object('choices', c.data#>'{journey,choices}', 'rep', c.data#>'{journey,rep}',
                            'ending', c.data#>'{journey,ending}') as details
  union all
  select 'guild', g.key, emberwake.saved_count(g.value->'step'), emberwake.saved_count(g.value->'count'),
         jsonb_build_object('done', g.value->'done')
  from jsonb_each(case when jsonb_typeof(c.data->'guild') = 'object' then c.data->'guild' end) g
  union all
  select 'order', (o.n - 1)::text, emberwake.saved_count(o.value),
         case when active then emberwake.saved_count(c.data#>'{journey,orders,done}') else 0 end,
         jsonb_build_object('active', active, 'done', emberwake.saved_count(o.value) = 5)
  from jsonb_array_elements(
    case when jsonb_typeof(c.data#>'{journey,orders,steps}') = 'array' then c.data#>'{journey,orders,steps}' end
  ) with ordinality o(value, n)
  cross join lateral (select coalesce(emberwake.saved_count(c.data#>'{journey,orders,active}') = o.n - 1, false) as active) a
  where active or emberwake.saved_count(o.value) > 0
  union all
  select 'court', (r.n - 1)::text, emberwake.saved_count(r.value->'step'), emberwake.saved_count(r.value->'progress'),
         jsonb_build_object('wins', r.value->'wins', 'shards', r.value->'shards', 'best', r.value->'best')
  from jsonb_array_elements(
    case when jsonb_typeof(c.data#>'{court,records}') = 'array' then c.data#>'{court,records}' end
  ) with ordinality r(value, n)
  where emberwake.saved_count(r.value->'step') > 0
) q
where q.step is not null;

-- Frontier is server-owned. Read only the last committed world checkpoint
-- and scores, using the same lifetime XP as the leaderboard.
create or replace view emberwake.frontier_pilots with (security_invoker = true) as
select s.world_id, s.pilot_id, p.name, s.level, s.xp,
       emberwake.saved_count(f.pilot->'hp') as hp, emberwake.saved_count(f.pilot->'power') as power,
       s.wins, emberwake.saved_count(f.pilot->'defeats') as defeats, s.clears, s.depth,
       emberwake.saved_count(f.pilot->'guild') as guild_id, w.updated_at
from emberwake.scores s join emberwake.pilots p on p.id = s.pilot_id
join emberwake.snapshots w on w.world_id = s.world_id
cross join lateral (select w.state->'people'->s.pilot_id as pilot) f;

create or replace view emberwake.frontier_inventory with (security_invoker = true) as
select w.world_id, p.id as pilot_id, p.name, i.key as item, emberwake.saved_count(i.value) as quantity, w.updated_at
from emberwake.snapshots w
cross join lateral jsonb_each(case when jsonb_typeof(w.state->'people') = 'object' then w.state->'people' end) f
join emberwake.pilots p on p.id = f.key
cross join lateral jsonb_each(case when jsonb_typeof(f.value->'bag') = 'object' then f.value->'bag' end) i
where emberwake.saved_count(i.value) > 0;

create or replace view emberwake.frontier_guilds with (security_invoker = true) as
select w.world_id, emberwake.saved_count(g.value->'id') as guild_id, g.value->>'name' as name,
       g.value->>'leader' as leader_id, p.name as leader_name,
       jsonb_array_length(m.members) as member_count, m.members,
       case when jsonb_typeof(g.value->'allies') = 'array' then g.value->'allies' else '[]'::jsonb end as allies,
       w.updated_at
from emberwake.snapshots w
cross join lateral jsonb_array_elements(case when jsonb_typeof(w.state->'guilds') = 'array' then w.state->'guilds' end) g
cross join lateral (select case when jsonb_typeof(g.value->'members') = 'array' then g.value->'members' else '[]'::jsonb end as members) m
left join emberwake.pilots p on p.id = g.value->>'leader'
where emberwake.saved_count(g.value->'id') is not null;

-- Listing inventory is held in escrow outside the seller's bag. A null
-- buyer means a public order. The expiration is stored in Unix milliseconds.
create or replace view emberwake.frontier_market with (security_invoker = true) as
select w.world_id, emberwake.saved_count(o.value->'id') as order_id,
       o.value->>'owner' as owner_id, seller.name as owner_name,
       o.value->>'buyer' as buyer_id, buyer.name as buyer_name,
       o.value->>'item' as item, emberwake.saved_count(o.value->'qty') as quantity,
       o.value->>'want' as want, emberwake.saved_count(o.value->'price') as price,
       case when emberwake.saved_count(o.value->'until') <= 8640000000000000
            then to_timestamp(emberwake.saved_count(o.value->'until') / 1000.0) end as expires_at,
       w.updated_at
from emberwake.snapshots w
cross join lateral jsonb_array_elements(case when jsonb_typeof(w.state->'orders') = 'array' then w.state->'orders' end) o
left join emberwake.pilots seller on seller.id = o.value->>'owner'
left join emberwake.pilots buyer on buyer.id = o.value->>'buyer'
where emberwake.saved_count(o.value->'id') is not null;

revoke all on emberwake.campaign_inventory, emberwake.campaign_gear, emberwake.campaign_skills,
  emberwake.campaign_quests, emberwake.frontier_pilots, emberwake.frontier_inventory,
  emberwake.frontier_guilds, emberwake.frontier_market
  from public, anon, authenticated, service_role, emberwake_server;
commit;

-- Read-only installation check. The SQL editor shows this result on success.
-- Empty player, save and score counts are expected before the first logins.
with counts as (
  select count(*) as game_tables, count(*) filter (where relrowsecurity) as tables_with_rls
  from pg_class where relnamespace = 'emberwake'::regnamespace and relkind = 'r'
), seats as (
  select world_id, count(*) as active
  from emberwake.sessions where expires_at > now() group by world_id
)
select w.id as world, g.seed, w.capacity,
  case when not w.enabled then 'disabled'
       when w.lease_until is null or w.lease_until <= now() then 'offline'
       when coalesce(s.active, 0) >= w.capacity then 'full'
       else 'open' end as status,
  case when w.enabled and w.lease_until > now() then coalesce(s.active, 0) else 0 end as active_players,
  (select count(*) from emberwake.scores r where r.world_id = w.id) as ranked_pilots,
  (select updated_at from emberwake.snapshots t where t.world_id = w.id) as last_frontier_save,
  (select count(*) from emberwake.pilots) as total_pilots,
  (select count(*) from emberwake.campaigns) as total_campaigns,
  c.game_tables, c.tables_with_rls,
  (select count(*) from pg_views where schemaname='emberwake') as admin_views,
  has_schema_privilege('anon','emberwake','USAGE') or
    has_schema_privilege('authenticated','emberwake','USAGE') as browser_access
from emberwake.worlds w cross join emberwake.settings g cross join counts c
left join seats s on s.world_id = w.id
order by w.id;
