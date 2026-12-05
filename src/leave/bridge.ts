import { requireOptionalNativeModule } from 'expo';
import type { LeavePayload } from './payload';

type DayliLeaveModule = {
  /** Start or update the countdown, or end it with null. */
  setLeave(json: string | null): Promise<void> | void;
};

/**
 * The native lock screen module (a Live Activity on iPhone, an ongoing countdown notification on
 * Android), once a build includes it. In Expo Go it is missing and this does nothing.
 */
const native = requireOptionalNativeModule<DayliLeaveModule>('DayliLeave');

export const leaveAlertAvailable = native != null;

let last: string | null = null;

/** Hands the countdown to the native side, skipping repeats so an update is only sent on change. */
export async function publishLeave(payload: LeavePayload | null): Promise<void> {
  if (!native) return;
  const json = payload ? JSON.stringify(payload) : null;
  if (json === last) return;
  await native.setLeave(json);
  last = json;
}
