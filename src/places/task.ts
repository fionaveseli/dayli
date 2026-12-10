import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { GEOFENCE_TASK, onPlaceEvent } from './geofence';

type GeofenceData = {
  eventType: Location.GeofencingEventType;
  region: Location.LocationRegion;
};

// Must be defined when the app starts, outside any screen: the phone may start Dayli in the
// background just to deliver a place event.
try {
  TaskManager.defineTask<GeofenceData>(GEOFENCE_TASK, async ({ data, error }) => {
    if (error || !data?.region?.identifier) return;
    const event = data.eventType === Location.GeofencingEventType.Enter ? 'arrive' : 'leave';
    await onPlaceEvent(data.region.identifier, event).catch(() => {});
  });
} catch {
  // Not available here (e.g. tests); place alerts just won't fire.
}
