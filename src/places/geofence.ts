import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import type { PlaceTrigger, Reminder } from '../data/types';
import { CHANNEL, PLACE_CATEGORY } from '../notifications/schedule';
import { dayIndexOf } from '../notifications/plan';
import { placeAlert, regionsFor, watchList, type PlaceWatch } from '../rules/places';
import { keyOf, mondayKey } from '../sync/dates';
import { placeAccess } from './device';

export const GEOFENCE_TASK = 'dayli-places';
const WATCH_KEY = 'dayli.places.watch.v1';
const FIRED_KEY = 'dayli.places.fired.v1';

let lastRegions = '';

/**
 * Hands the phone the places to watch, and saves what the alert says, so it works with the
 * app closed. Watches nothing when place reminders are off or location isn't allowed all the time.
 * Returns how many places are watched.
 */
export async function syncGeofences(on: boolean, reminders: Reminder[], now = new Date()) {
  await AsyncStorage.setItem(WATCH_KEY, JSON.stringify(watchList(reminders, mondayKey(now))));
  const regions = on && (await placeAccess(false)) === 'always' ? regionsFor(reminders) : [];
  const started = await Location.hasStartedGeofencingAsync(GEOFENCE_TASK).catch(() => false);
  if (!regions.length) {
    if (started) await Location.stopGeofencingAsync(GEOFENCE_TASK);
    lastRegions = '';
    return 0;
  }
  const key = JSON.stringify(regions);
  if (!started || key !== lastRegions) {
    await Location.startGeofencingAsync(GEOFENCE_TASK, regions);
    lastRegions = key;
  }
  return regions.length;
}

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const v = await AsyncStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** The phone crossed into or out of a watched place: alert if the reminder is due. */
export async function onPlaceEvent(id: string, event: PlaceTrigger, now = new Date()) {
  const watch = await readJson<PlaceWatch | null>(WATCH_KEY, null);
  const fired = await readJson<Record<string, string>>(FIRED_KEY, {});
  const today = keyOf(now);
  const alert = placeAlert(watch, id, event, dayIndexOf(now), today, mondayKey(now), fired[id]);
  if (!alert) return false;
  await AsyncStorage.setItem(FIRED_KEY, JSON.stringify({ ...fired, [id]: today }));
  await Notifications.scheduleNotificationAsync({
    content: {
      title: alert.title,
      body: alert.body,
      categoryIdentifier: PLACE_CATEGORY,
      data: { reminderId: alert.reminderId, day: alert.day },
    },
    trigger: { channelId: CHANNEL },
  });
  return true;
}
