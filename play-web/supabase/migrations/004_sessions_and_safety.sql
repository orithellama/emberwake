-- Additive upgrade after 002. Private to the running game and database administrators.
begin;
create table if not exists emberwake.browser_sessions (
  fingerprint text primary key check(length(fingerprint)=64),
  user_id uuid not null references auth.users(id) on delete cascade,
  sealed bytea not null check(octet_length(sealed) between 29 and 32768),
  expires_at timestamptz not null
);
create index if not exists browser_expiry on emberwake.browser_sessions(expires_at);
create table if not exists emberwake.safety_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  kind text not null check(kind in ('report','validation')),
  subject text not null,
  actor text,
  reason text not null check(length(reason) between 1 and 100),
  reviewed boolean not null default false
);
create index if not exists safety_events_review on emberwake.safety_events(reviewed,at);
create table if not exists emberwake.chat_mutes (
  pilot_id text primary key,
  until_at timestamptz not null
);
do $$
declare t text;
begin
  foreach t in array array['browser_sessions','safety_events','chat_mutes'] loop
    execute format('alter table emberwake.%I enable row level security', t);
    execute format('revoke all on emberwake.%I from public, anon, authenticated, service_role', t);
    execute format('drop policy if exists server_only on emberwake.%I', t);
    execute format('create policy server_only on emberwake.%I to emberwake_server using (true) with check (true)', t);
  end loop;
end $$;
grant select,insert,delete,update(sealed) on emberwake.browser_sessions to emberwake_server;
grant insert(kind,subject,actor,reason) on emberwake.safety_events to emberwake_server;
grant select on emberwake.chat_mutes to emberwake_server;
commit;
