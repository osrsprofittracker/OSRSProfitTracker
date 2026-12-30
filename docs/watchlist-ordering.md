# Watchlist ordering setup

Run the following SQL manually in the Supabase SQL Editor before deploying the watchlist reordering feature. This adds a saved position to the existing `public.watchlist_items` table and an atomic reorder function. The initial positions preserve each user's current newest-first order. New items are appended to the end of the watchlist.

The function uses the caller's existing table permissions and row-level security. It only changes positions for `auth.uid()` and rejects incomplete, duplicated, or foreign item IDs. It does not update target prices, names, or notes. No new table or RLS policy is needed.

```sql
begin;

alter table public.watchlist_items
  add column if not exists position integer;

with ranked_items as (
  select id,
    (row_number() over (
      partition by user_id
      order by created_at desc, id asc
    ) - 1)::integer as initial_position
  from public.watchlist_items
)
update public.watchlist_items as item
set position = ranked_items.initial_position
from ranked_items
where item.id = ranked_items.id
  and item.position is null;

alter table public.watchlist_items
  alter column position set default 0,
  alter column position set not null;

create or replace function public.reorder_watchlist_items(item_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  owned_count bigint;
begin
  if current_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if item_ids is null or cardinality(item_ids) = 0
    or array_ndims(item_ids) <> 1 then
    raise exception 'Provide an ordered list of watchlist item IDs'
      using errcode = '22023';
  end if;

  -- Serialize reorders and prevent included rows being deleted during a reorder.
  perform id
  from public.watchlist_items
  where user_id = current_user_id
  order by id
  for update;

  select count(*) into owned_count
  from public.watchlist_items
  where user_id = current_user_id;

  if cardinality(item_ids) <> owned_count
    or cardinality(item_ids) <> (
      select count(distinct supplied.id)
      from unnest(item_ids) as supplied(id)
    )
    or exists (
      select 1
      from unnest(item_ids) as supplied(id)
      where not exists (
        select 1
        from public.watchlist_items as item
        where item.id = supplied.id
          and item.user_id = current_user_id
      )
    ) then
    raise exception 'Watchlist changed. Refresh it before reordering'
      using errcode = '22023';
  end if;

  update public.watchlist_items as item
  set position = (ordered.ordinality - 1)::integer
  from unnest(item_ids) with ordinality as ordered(id, ordinality)
  where item.id = ordered.id
    and item.user_id = current_user_id;
end;
$$;

revoke all on function public.reorder_watchlist_items(uuid[]) from public, anon;
grant execute on function public.reorder_watchlist_items(uuid[]) to authenticated;

commit;
```

After applying the SQL, drag an item's handle or use its up/down controls on the Watchlist page, then refresh to confirm the order is retained. A failed save restores the saved order and displays an error. Clicking an item's name or icon opens `/graphs?item=<item_id>`; Ctrl/Cmd-click opens the same graph in a new tab.
