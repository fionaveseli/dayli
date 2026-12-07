import * as Location from 'expo-location';
import type { Point } from '../rules/travel';

export type Access = 'granted' | 'denied' | 'undetermined';

/** Location access for the journey from where the phone is. Asks only when `ask` is true. */
export async function locationAccess(ask: boolean): Promise<Access> {
  const cur = await Location.getForegroundPermissionsAsync();
  if (cur.granted) return 'granted';
  if (!ask || !cur.canAskAgain) return cur.status === 'undetermined' ? 'undetermined' : 'denied';
  return (await Location.requestForegroundPermissionsAsync()).granted ? 'granted' : 'denied';
}

/** Where the phone is, or null without access. A recent fix is good enough. */
export async function here(): Promise<Point | null> {
  if ((await locationAccess(false)) !== 'granted') return null;
  const p =
    (await Location.getLastKnownPositionAsync({ maxAge: 15 * 60 * 1000 })) ??
    (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
  return p ? { lat: p.coords.latitude, lng: p.coords.longitude } : null;
}

/** A place name or address to a point, with the phone's own geocoder. */
export async function geocode(place: string): Promise<Point | null> {
  const [hit] = await Location.geocodeAsync(place);
  return hit ? { lat: hit.latitude, lng: hit.longitude } : null;
}
