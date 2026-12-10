-- Place reminders (task 32): a reminder can go off when you arrive at or leave a place
-- instead of at a time. Null for timed reminders.
-- { "name": "the office", "on": "leave", "at": { "lat": 41.33, "lng": 19.82 } }
alter table public.reminders
  add column place jsonb
    check (place is null or (place ? 'name' and place->>'on' in ('arrive', 'leave')));
