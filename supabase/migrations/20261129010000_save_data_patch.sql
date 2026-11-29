-- Merges changed top-level AppData keys into the teacher's row if it is still at base_rev.
-- Returns the new rev, or null when another device saved first.
create function public.save_data(base_rev integer, patch jsonb)
returns integer
language sql
security invoker
set search_path = ''
as $$
  update public.app_data
  set data = data || patch, rev = rev + 1, updated_at = now()
  where user_id = (select auth.uid()) and rev = base_rev
  returning rev;
$$;

revoke execute on function public.save_data(integer, jsonb) from public, anon;
grant execute on function public.save_data(integer, jsonb) to authenticated;
