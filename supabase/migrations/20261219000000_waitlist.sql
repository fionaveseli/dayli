-- Website waitlist (task 39). Written only by the `waitlist` Edge Function, which uses the
-- service role. No policies, so nobody can read or write it through the public API.
-- Read it in the Supabase dashboard (Table editor or SQL editor).

create table public.waitlist (
  id bigint generated always as identity primary key,
  email text not null check (char_length(email) <= 254 and email = lower(email)),
  created_at timestamptz not null default now()
);

create unique index waitlist_email on public.waitlist (email);

alter table public.waitlist enable row level security;
