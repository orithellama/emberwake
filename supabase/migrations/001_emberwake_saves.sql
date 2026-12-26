-- Optional later migration. The local game does not read or write this table.
begin;

create table public.emberwake_saves (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  slot smallint not null default 1 check (slot > 0),
  save_data jsonb not null check (
    jsonb_typeof(save_data) = 'object'
    and save_data @> '{"version": 1}'
    and save_data ?& array['seed','r','progress','bag']
  ),
  updated_at timestamptz not null default now(),
  primary key (owner_id, slot)
);

alter table public.emberwake_saves enable row level security;
revoke all on public.emberwake_saves from public, anon, authenticated;
grant select,insert,update,delete on public.emberwake_saves to authenticated;

create policy "Players manage their own save slots"
on public.emberwake_saves for all to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);

create function public.emberwake_stamp_save()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger stamp_save before insert or update on public.emberwake_saves
for each row execute function public.emberwake_stamp_save();
commit;
