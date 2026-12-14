import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { knownPlace } from '../rules/places';
import { usePlan } from '../store';
import { geocode } from '../travel/device';
import { syncGeofences } from './geofence';

/**
 * Finds where named places are (from another reminder, or the phone's geocoder) and keeps the
 * phone watching the places of place reminders while they are turned on.
 */
export function PlaceSync() {
  const { ready, reminders, settings, apply } = usePlan();
  const on = !!settings.placeOn;
  const tried = useRef(new Set<string>());

  useEffect(() => {
    if (!ready) return;
    for (const r of reminders) {
      const p = r.place;
      if (!p || p.at || !p.name.trim()) continue;
      const key = `${r.id}:${p.name}`;
      if (tried.current.has(key)) continue;
      tried.current.add(key);
      const known = knownPlace(reminders, p.name, r.id);
      (known ? Promise.resolve(known) : geocode(p.name))
        .then((at) => {
          if (!at) return;
          // Only if the place is still the same one (it may have been edited meanwhile).
          apply((plan) => ({
            ...plan,
            reminders: plan.reminders.map((x) =>
              x.id === r.id && x.place && !x.place.at && x.place.name === p.name
                ? { ...x, place: { ...x.place, at } }
                : x,
            ),
          }));
        })
        .catch(() => {});
    }
  }, [ready, reminders, apply]);

  useEffect(() => {
    if (!ready) return;
    const run = () => syncGeofences(on, reminders).catch(() => {});
    run();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && run());
    return () => sub.remove();
  }, [ready, on, reminders]);

  return null;
}
