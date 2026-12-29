-- Run after 002. Private saves, social links and activity results never enter
-- the official campaign, seat, score or snapshot tables.
begin;

create table if not exists emberwake.private_servers (
  id uuid primary key,
  owner uuid unique not null references emberwake.pilots(user_id) on delete cascade,
  name text not null check (char_length(name) between 2 and 28),
  seed integer not null check (seed between 1 and 999999),
  password_hash text not null check (password_hash ~ '^[0-9a-f]{32}:[0-9a-f]{64}$'),
  mode text not null check (mode in ('pvp','pve')),
  capacity smallint not null check (capacity between 2 and 8),
  host uuid,
  state jsonb check (jsonb_typeof(state) = 'object'),
  links jsonb not null default '[]' check (jsonb_typeof(links) = 'array')
);
create unique index if not exists private_server_names on emberwake.private_servers(lower(name));

create table if not exists emberwake.private_members (
  room uuid not null references emberwake.private_servers(id) on delete cascade,
  account uuid not null references emberwake.pilots(user_id) on delete cascade,
  id text unique not null check (id ~ '^[0-9a-f]{32}$'),
  allowed boolean not null default true,
  granted boolean not null default true,
  campaign jsonb not null check (jsonb_typeof(campaign) = 'object'),
  primary key(room, account)
);
create index if not exists private_members_by_account on emberwake.private_members(account);

do $$
declare t text;
begin
  foreach t in array array['private_servers','private_members'] loop
    execute format('alter table emberwake.%I enable row level security', t);
    execute format('revoke all on emberwake.%I from public, anon, authenticated, service_role', t);
    execute format('drop policy if exists server_only on emberwake.%I', t);
    execute format('create policy server_only on emberwake.%I to emberwake_server using (true) with check (true)', t);
    execute format('grant select, insert on emberwake.%I to emberwake_server', t);
  end loop;
end;
$$;
grant update (password_hash, host, state, links) on emberwake.private_servers to emberwake_server;
grant update (allowed, granted, campaign) on emberwake.private_members to emberwake_server;
commit;
