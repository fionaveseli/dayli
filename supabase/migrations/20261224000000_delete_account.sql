-- Delete my account (task 40). Both app stores ask for this inside the app.
-- Removes the signed-in user; every table that belongs to a user is deleted with it
-- (on delete cascade). The caller can only ever delete themselves.

create or replace function public.delete_my_account()
returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = (select auth.uid());
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
