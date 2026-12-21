-- Deletions are forgotten 90 days after the account heard of them, not after the user made them.
-- A device can send a deletion late, and the other devices still need time to see it.
alter table public.records add column received_at timestamptz not null default clock_timestamp();

-- Saves changes of the signed-in user: [{kind, id, data, deleted, updatedAt}, ...].
-- Sending the same changes again has no effect.
create or replace function public.push_records(changes jsonb) returns void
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

  insert into public.records as saved (user_id, kind, id, data, deleted, updated_at, rev, received_at)
  select
    owner,
    change.kind,
    change.id,
    case when change.deleted then null else change.data end,
    change.deleted,
    -- A clock that runs ahead must not win forever. (`least` alone would accept a missing time.)
    case when change.updated_at is not null then least(change.updated_at, now_ms + 60000) end,
    last_rev + row_number() over (),
    clock_timestamp()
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
    set data = excluded.data, deleted = excluded.deleted, updated_at = excluded.updated_at, rev = excluded.rev,
      received_at = excluded.received_at
    where excluded.updated_at > saved.updated_at;

  -- Never the row with the highest rev: its number would be given out again.
  delete from public.records
  where user_id = owner
    and deleted
    and received_at < clock_timestamp() - interval '90 days'
    and rev < (select max(rev) from public.records where user_id = owner);
end;
$$;
