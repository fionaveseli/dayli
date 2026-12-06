import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import {
  calendarAccess,
  phoneCalendars,
  phoneEvents,
  type Access,
  type PhoneCalendar,
} from './device';
import { eventsToFixed, syncWindow, type SyncedFixed } from './events';

export const CALENDAR_KEY = 'dayli.calendars.v1';

/** Saved on this phone only: the calendars belong to the phone, not the account. */
type Saved = {
  on: boolean;
  /** Calendars turned off; new ones are read unless turned off. */
  off: string[];
  events: SyncedFixed[];
  /** When the calendars were last read, as an ISO time. */
  at: string | null;
};
const EMPTY: Saved = { on: false, off: [], events: [], at: null };

export type CalendarSync = Saved & {
  access: Access | null;
  calendars: PhoneCalendar[];
  busy: boolean;
  setOn: (on: boolean) => void;
  setCalendar: (id: string, on: boolean) => void;
  refresh: () => void;
};

const Ctx = createContext<CalendarSync | null>(null);

type Read = { access: Access | null; calendars?: PhoneCalendar[]; events?: SyncedFixed[] };

/** Reads the calendars and the events of the coming weeks. On failure, keeps what was read before. */
async function readPhone(ask: boolean, off: string[]): Promise<Read> {
  try {
    const access = await calendarAccess(ask);
    if (access !== 'granted') return { access };
    const calendars = await phoneCalendars();
    const ids = calendars.filter((c) => !off.includes(c.id)).map((c) => c.id);
    const { from, to } = syncWindow(new Date());
    const events = eventsToFixed(await phoneEvents(ids, from, to), calendars);
    return { access, calendars, events };
  } catch {
    return { access: null };
  }
}
const NONE: SyncedFixed[] = [];

/** Reads the phone's calendars when turned on, and again whenever the app comes back. */
export function CalendarSyncProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState<Saved>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [access, setAccess] = useState<Access | null>(null);
  const [calendars, setCalendars] = useState<PhoneCalendar[]>([]);
  const [busy, setBusy] = useState(false);
  const latest = useRef(saved);
  useEffect(() => {
    latest.current = saved;
  }, [saved]);

  useEffect(() => {
    AsyncStorage.getItem(CALENDAR_KEY)
      .then((raw) => raw && setSaved({ ...EMPTY, ...JSON.parse(raw) }))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(CALENDAR_KEY, JSON.stringify(saved)).catch(() => {});
  }, [saved, loaded]);

  /** Puts what was read into state. Called only once reading has finished. */
  const take = useCallback((r: Read) => {
    if (r.access) setAccess(r.access);
    if (r.calendars) setCalendars(r.calendars);
    if (r.access && r.access !== 'granted') setSaved((s) => ({ ...s, events: [] }));
    else if (r.events) {
      const events = r.events;
      setSaved((s) => (s.on ? { ...s, events, at: new Date().toISOString() } : s));
    }
    setBusy(false);
  }, []);
  const read = useCallback(
    (ask: boolean, off?: string[]) => {
      setBusy(true);
      readPhone(ask, off ?? latest.current.off).then(take);
    },
    [take],
  );

  useEffect(() => {
    if (!loaded || !saved.on) return;
    readPhone(false, latest.current.off).then(take);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') readPhone(false, latest.current.off).then(take);
    });
    return () => sub.remove();
  }, [loaded, saved.on, take]);

  const setOn = useCallback(
    (on: boolean) => {
      setSaved((s) => ({ ...s, on, events: on ? s.events : [], at: on ? s.at : null }));
      if (on) read(true);
    },
    [read],
  );
  const setCalendar = useCallback(
    (id: string, on: boolean) => {
      const off = on
        ? latest.current.off.filter((x) => x !== id)
        : [...latest.current.off.filter((x) => x !== id), id];
      setSaved((s) => ({ ...s, off }));
      read(false, off);
    },
    [read],
  );
  const refresh = useCallback(() => {
    read(true);
  }, [read]);

  const value = useMemo(
    () => ({ ...saved, access, calendars, busy, setOn, setCalendar, refresh }),
    [saved, access, calendars, busy, setOn, setCalendar, refresh],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCalendarSync(): CalendarSync {
  const v = useContext(Ctx);
  if (!v) throw new Error('useCalendarSync must be used inside CalendarSyncProvider');
  return v;
}

/** The calendar events to show in the plan; none when sync is off or not set up. */
export function useSyncedFixed(): SyncedFixed[] {
  const v = useContext(Ctx);
  return v?.on ? v.events : NONE;
}
