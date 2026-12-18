import { useEffect } from 'react';
import { AppState } from 'react-native';

import { dateKey } from '../rules/autopilot';
import { telemetryOf } from '../rules/telemetry';
import { usePlan } from '../store';
import { flush, installCrashHandler, openedToday, setTelemetry } from './telemetry';

/** Follows the Privacy settings, catches crashes, and sends what is waiting when the app opens. */
export function TelemetrySync() {
  const { ready, settings } = usePlan();
  const { usage, crashes } = telemetryOf(settings);

  useEffect(() => {
    installCrashHandler();
  }, []);

  useEffect(() => {
    if (!ready) return;
    setTelemetry({ usage, crashes });
    const send = () => {
      openedToday(dateKey(new Date()))
        .then(flush)
        .catch(() => {});
    };
    send();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && send());
    return () => sub.remove();
  }, [ready, usage, crashes]);

  return null;
}
