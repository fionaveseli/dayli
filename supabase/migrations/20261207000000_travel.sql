-- Travel time (task 31): a "time to leave" reminder can name where you're going,
-- where you leave from (empty = where the phone is) and how you travel. The app
-- works out the journey and keeps the last one in `trip`, so the alert comes in time.
alter table public.reminders
  add column travel_to text not null default '',
  add column travel_from text not null default '',
  add column travel_mode text not null default 'drive'
    check (travel_mode in ('drive', 'transit', 'walk', 'cycle')),
  -- { "min": 25, "key": "drive||school", "at": "2026-12-07T08:00:00Z", "live": true }
  add column trip jsonb;
