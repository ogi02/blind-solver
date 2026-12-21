-- Everything a user saves (settings, letter pairs, algs, review logs) is one kind of row,
-- so there is one access rule and one sync path. The app checks the contents of `data`.
create table public.records (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind ~ '^[a-zA-Z]{1,32}$'),
  id text not null check (char_length(id) between 1 and 200),
  -- Null once deleted. Deleted rows stay for 90 days, so that other devices hear about it.
  data jsonb check (octet_length(data::text) <= 20000),
  deleted boolean not null default false,
  -- When the user made the change, in milliseconds. The newest change wins.
  updated_at bigint not null,
  -- Grows with every accepted change of this user. Devices ask for everything after the last one they saw.
  rev bigint not null,
  primary key (user_id, kind, id)
);

create unique index records_user_rev on public.records (user_id, rev);

alter table public.records enable row level security;

create policy "Users read their own records" on public.records
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- Reading only: every change goes through push_records.
revoke all on public.records from anon, authenticated;
grant select on public.records to authenticated;

-- Saves changes of the signed-in user: [{kind, id, data, deleted, updatedAt}, ...].
-- Sending the same changes again has no effect.
create function public.push_records(changes jsonb) returns void
  language plpgsql
  security definer
  set search_path = ''
as $$
declare
  owner uuid := auth.uid();
  now_ms bigint := floor(extract(epoch from clock_timestamp()) * 1000);
  last_rev bigint;
begin
  if owner is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if jsonb_typeof(changes) is distinct from 'array' or jsonb_array_length(changes) > 500 then
    raise exception 'expected an array of at most 500 changes' using errcode = '22023';
  end if;

  -- One push per user at a time. Otherwise a lower rev could become visible after a higher one,
  -- and a device that had already read past it would miss that change.
  perform pg_advisory_xact_lock(hashtextextended(owner::text, 0));
  select coalesce(max(rev), 0) into last_rev from public.records where user_id = owner;

  insert into public.records as saved (user_id, kind, id, data, deleted, updated_at, rev)
  select
    owner,
    change.kind,
    change.id,
    case when change.deleted then null else change.data end,
    change.deleted,
    -- A clock that runs ahead must not win forever. (`least` alone would accept a missing time.)
    case when change.updated_at is not null then least(change.updated_at, now_ms + 60000) end,
    last_rev + row_number() over ()
  from (
    select distinct on (item ->> 'kind', item ->> 'id')
      item ->> 'kind' as kind,
      item ->> 'id' as id,
      item -> 'data' as data,
      coalesce((item ->> 'deleted')::boolean, false) as deleted,
      (item ->> 'updatedAt')::bigint as updated_at
    from jsonb_array_elements(changes) as item
    order by item ->> 'kind', item ->> 'id', (item ->> 'updatedAt')::bigint desc
  ) as change
  on conflict (user_id, kind, id) do update
    set data = excluded.data, deleted = excluded.deleted, updated_at = excluded.updated_at, rev = excluded.rev
    where excluded.updated_at > saved.updated_at;

  -- Never the row with the highest rev: its number would be given out again.
  delete from public.records
  where user_id = owner
    and deleted
    and updated_at < now_ms - 90 * 86400000::bigint
    and rev < (select max(rev) from public.records where user_id = owner);
end;
$$;

revoke all on function public.push_records(jsonb) from public, anon;
grant execute on function public.push_records(jsonb) to authenticated;
