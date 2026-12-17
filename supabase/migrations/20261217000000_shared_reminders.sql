-- Shared reminders (task 36): share one reminder with one other person, e.g. the school pickup.
-- The owner creates an invite with a code; the other person joins with it. Both see the reminder,
-- either can say "I'll do it" for a day, and either can tick it off.

create table public.reminder_shares (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reminder_id text not null,
  owner_name text not null default '',
  -- null until someone joins with the code
  member_id uuid references auth.users (id) on delete cascade,
  member_name text not null default '',
  code text not null unique check (code ~ '^[A-Z0-9]{6}$'),
  -- per local date: { "2026-12-17": { "taken": "member", "done": "owner" } }
  days jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, reminder_id),
  foreign key (owner_id, reminder_id) references public.reminders (user_id, id) on delete cascade,
  check (member_id is null or member_id <> owner_id)
);

create index reminder_shares_member on public.reminder_shares (member_id);

create trigger touch_reminder_shares before update on public.reminder_shares
  for each row execute function public.touch_updated_at();

alter table public.reminder_shares enable row level security;

-- Both people can see the share. Only the owner creates it; either one can end it.
-- Joining and per-day changes go through the functions below, which check who is asking.
create policy "owner or member reads" on public.reminder_shares
  for select to authenticated
  using (owner_id = (select auth.uid()) or member_id = (select auth.uid()));

create policy "owner creates" on public.reminder_shares
  for insert to authenticated
  with check (owner_id = (select auth.uid()) and member_id is null);

create policy "owner or member ends" on public.reminder_shares
  for delete to authenticated
  using (owner_id = (select auth.uid()) or member_id = (select auth.uid()));

-- Join with a code. Returns the share, or nothing if the code is wrong or already used.
create or replace function public.join_reminder_share(p_code text, p_name text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  update reminder_shares
     set member_id = auth.uid(), member_name = left(coalesce(p_name, ''), 60)
   where code = upper(p_code) and member_id is null and owner_id <> auth.uid()
  returning id into v_id;
  return v_id;
end;
$$;

-- Say "I'll do it" (p_taken) or tick it off (p_done) for one day. Null leaves that part alone;
-- false clears it. Only the owner and the member can change it.
create or replace function public.set_reminder_share_day(
  p_share uuid, p_date date, p_taken boolean, p_done boolean
)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_share reminder_shares;
  v_side text;
  v_day jsonb;
begin
  select * into v_share from reminder_shares where id = p_share for update;
  if v_share.id is null then return null; end if;
  if v_share.owner_id = auth.uid() then v_side := 'owner';
  elsif v_share.member_id = auth.uid() then v_side := 'member';
  else return null;
  end if;

  v_day := coalesce(v_share.days -> p_date::text, '{}');
  if p_taken is true then v_day := v_day || jsonb_build_object('taken', v_side);
  elsif p_taken is false and v_day ->> 'taken' = v_side then v_day := v_day - 'taken';
  end if;
  if p_done is true then v_day := v_day || jsonb_build_object('done', v_side);
  elsif p_done is false then v_day := v_day - 'done';
  end if;

  update reminder_shares
     -- keep about two months of days
     set days = (
       select coalesce(jsonb_object_agg(k, v), '{}')
         from jsonb_each(days || jsonb_build_object(p_date::text, v_day)) as e(k, v)
        where k >= (current_date - 60)::text
     )
   where id = p_share
  returning days into v_share.days;
  return v_share.days;
end;
$$;

-- The reminders shared with me, with what the member needs to show them.
-- The member never reads the owner's reminders table directly.
create or replace function public.reminders_shared_with_me()
returns table (
  id uuid, reminder_id text, owner_name text, member_name text, member_id uuid, code text,
  days jsonb, title text, cat text, weekdays smallint[], time_min integer, lead integer,
  leave boolean, note text, starts_on date, ends_on date
)
language sql stable security definer set search_path = public as $$
  select s.id, s.reminder_id, s.owner_name, s.member_name, s.member_id, s.code, s.days,
         r.title, r.cat, r.weekdays, r.time_min, r.lead, r.leave, r.note, r.starts_on, r.ends_on
    from reminder_shares s
    join reminders r on r.user_id = s.owner_id and r.id = s.reminder_id
   where s.member_id = auth.uid();
$$;

revoke all on function public.join_reminder_share(text, text) from public, anon;
revoke all on function public.set_reminder_share_day(uuid, date, boolean, boolean) from public, anon;
revoke all on function public.reminders_shared_with_me() from public, anon;
grant execute on function public.join_reminder_share(text, text) to authenticated;
grant execute on function public.set_reminder_share_day(uuid, date, boolean, boolean) to authenticated;
grant execute on function public.reminders_shared_with_me() to authenticated;
