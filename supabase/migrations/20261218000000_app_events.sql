-- Crash reports and usage counts (task 37). Anonymous by design: no user id, no device id.
-- The app can only add rows; nobody can read them through the API. Read them in the
-- Supabase dashboard (Table editor or SQL editor), which uses the service role.

create table public.app_events (
  id bigint generated always as identity primary key,
  name text not null check (
    name in ('app_open', 'onboarding_done', 'plan_approved', 'item_added', 'task_done', 'crash')
  ),
  -- Small fixed properties, e.g. { "kind": "rem", "via": "quickadd" } or a scrubbed crash.
  props jsonb not null default '{}' check (jsonb_typeof(props) = 'object' and pg_column_size(props) < 2048),
  -- Rounded down to the hour on the phone.
  at timestamptz not null,
  platform text not null check (platform in ('ios', 'android', 'web')),
  version text not null check (char_length(version) <= 20),
  received_at timestamptz not null default now()
);

create index app_events_name_at on public.app_events (name, at);

alter table public.app_events enable row level security;

create policy "anyone adds" on public.app_events
  for insert to anon, authenticated
  with check (true);

-- Old rows are not needed: keep 90 days. Run by hand, or schedule it with pg_cron:
--   delete from public.app_events where received_at < now() - interval '90 days';
