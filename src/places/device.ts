import * as Location from 'expo-location';
import { locationAccess } from '../travel/device';

/** `always` lets Dayli notice places with the app closed; `inUse` is only while it is open. */
export type PlaceAccess = 'always' | 'inUse' | 'denied';

/**
 * Location access for place reminders. They need it all the time (iPhone: Always,
 * Android: Allow all the time), asked after "while using the app". Asks only when `ask` is true.
 */
export async function placeAccess(ask: boolean): Promise<PlaceAccess> {
  if ((await locationAccess(ask)) !== 'granted') return 'denied';
  const bg = await Location.getBackgroundPermissionsAsync();
  if (bg.granted) return 'always';
  if (!ask || !bg.canAskAgain) return 'inUse';
  return (await Location.requestBackgroundPermissionsAsync()).granted ? 'always' : 'inUse';
}
