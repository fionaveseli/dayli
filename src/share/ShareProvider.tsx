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

import type { Reminder } from '../data/types';
import { asReminder, reconcile, type Share, type SharedWithMe, type Side } from '../rules';
import { usePlan } from '../store';
import { useAuth } from '../sync';
import { supabase } from '../sync/client';
import { addKey, keyOf, mondayKey } from '../sync/dates';
import * as api from './api';

/** How often both phones look for the other person's changes while Dayli is open. */
const REFRESH_MS = 2 * 60_000;

export type ShareValue = {
  /** Sharing needs an account: false when signed out or not set up. */
  on: boolean;
  /** Reminders I share, by reminder id. */
  mine: Share[];
  /** Reminders shared with me. */
  withMe: SharedWithMe[];
  /** Shared-with-me reminders in this week, for the screens. `quiet` is for alerts. */
  sharedReminders: (quiet?: boolean) => Reminder[];
  /** A name to put on new invites, from the account. */
  myName: string;
  refresh: () => Promise<void>;
  invite: (reminderId: string, name: string) => Promise<string | null>;
  join: (code: string, name: string) => Promise<string | null>;
  /** Say "I'll do it" for a day, or let go of it. */
  take: (shareId: string, take: boolean, date?: string) => Promise<void>;
  /** Tick a day off for both, or untick it. */
  tick: (shareId: string, done: boolean, date?: string) => Promise<void>;
  end: (shareId: string) => Promise<void>;
};

const OFF: ShareValue = {
  on: false,
  mine: [],
  withMe: [],
  sharedReminders: () => [],
  myName: '',
  refresh: async () => {},
  invite: async () => 'Sign in to share reminders.',
  join: async () => 'Sign in to join a shared reminder.',
  take: async () => {},
  tick: async () => {},
  end: async () => {},
};

/** Exported for tests, which hand the screens a ready-made value. */
export const ShareContext = createContext<ShareValue>(OFF);
const Ctx = ShareContext;
export const useShares = () => useContext(Ctx);

const today = () => keyOf(new Date());
const weekDates = () => {
  const m = mondayKey(new Date());
  return Array.from({ length: 7 }, (_, i) => addKey(m, i));
};
const dayOf = (d = new Date()) => (d.getDay() + 6) % 7;

/**
 * Shared reminders for the signed-in person: the ones they share and the ones shared with them.
 * Keeps the owner's own tick on a shared reminder and the shared tick the same for today.
 */
export function ShareProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const plan = usePlan();
  const userId = session?.user.id ?? null;
  const [mine, setMine] = useState<Share[]>([]);
  const [withMe, setWithMe] = useState<SharedWithMe[]>([]);
  // Whose shares are loaded, so another account never sees the last one's.
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabase || !userId) return null;
    try {
      const [m, w] = await Promise.all([api.loadMine(supabase, userId), api.loadWithMe(supabase)]);
      return { m, w, for: userId };
    } catch {
      // Offline: keep what we have and try again later.
      return null;
    }
  }, [userId]);
  const show = useCallback((got: Awaited<ReturnType<typeof load>>) => {
    if (!got) return;
    setMine(got.m);
    setWithMe(got.w);
    setLoadedFor(got.for);
  }, []);
  const refresh = useCallback(async () => show(await load()), [load, show]);

  useEffect(() => {
    if (!userId) return;
    let live = true;
    const pull = () => load().then((got) => live && show(got));
    void pull();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void pull();
    }, REFRESH_MS);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void pull());
    return () => {
      live = false;
      clearInterval(timer);
      sub.remove();
    };
  }, [userId, load, show]);

  const sideOf = useCallback(
    (shareId: string): Side | null =>
      mine.some((s) => s.id === shareId)
        ? 'owner'
        : withMe.some((s) => s.id === shareId)
          ? 'member'
          : null,
    [mine, withMe],
  );

  const setDays = useCallback((shareId: string, days: Share['days']) => {
    setMine((xs) => xs.map((s) => (s.id === shareId ? { ...s, days } : s)));
    setWithMe((xs) => xs.map((s) => (s.id === shareId ? { ...s, days } : s)));
  }, []);

  const change = useCallback(
    async (shareId: string, date: string, c: { taken?: boolean; done?: boolean }) => {
      if (!supabase || !sideOf(shareId)) return;
      try {
        const days = await api.setDay(supabase, shareId, date, c);
        if (days) setDays(shareId, days);
      } catch {
        // Offline: the next refresh shows how it stands.
      }
    },
    [sideOf, setDays],
  );

  // Owner side: today's tick on my reminder and the shared tick stay the same.
  const { reminders, markReminderDone, toggleReminder } = plan;
  const before = useRef<Record<string, boolean>>({});
  // A tick on its way to the account: a refresh that started earlier mustn't undo it.
  const sending = useRef(new Set<string>());
  useEffect(() => {
    if (!userId || loadedFor !== userId) return;
    const date = today();
    const d = dayOf();
    for (const s of mine) {
      const r = reminders.find((x) => x.id === s.reminderId);
      if (!s.memberId || !r || !r.days.includes(d) || sending.current.has(s.id)) continue;
      const ticked = r.doneDays.includes(d);
      const what = reconcile(before.current[s.id], ticked, s.days[date]);
      if (what === 'push-done' || what === 'push-undone') {
        before.current[s.id] = ticked;
        sending.current.add(s.id);
        void change(s.id, date, { done: what === 'push-done' }).finally(() =>
          sending.current.delete(s.id),
        );
      } else if (what === 'pull-done') {
        before.current[s.id] = true;
        markReminderDone(r.id, d);
      } else if (what === 'pull-undone') {
        before.current[s.id] = false;
        toggleReminder(r.id, d);
      } else before.current[s.id] = ticked;
    }
  }, [userId, loadedFor, mine, reminders, markReminderDone, toggleReminder, change]);

  const value = useMemo<ShareValue>(() => {
    if (!supabase || !userId) return OFF;
    if (loadedFor !== userId) {
      // Signed in, but the account hasn't answered yet (or the phone is offline).
      const wait = async () =>
        'Couldn’t reach your account yet. Check the connection and try again.';
      return { ...OFF, on: true, refresh, invite: wait, join: wait };
    }
    const client = supabase;
    const email = session?.user.email ?? '';
    const local = email
      .split('@')[0]
      .replace(/[._\d]+/g, ' ')
      .trim();
    return {
      on: true,
      // A reminder that was deleted keeps its share only until the deletion reaches the account.
      mine: mine.filter((s) => reminders.some((r) => r.id === s.reminderId)),
      withMe,
      sharedReminders: (quiet = false) => {
        const dates = weekDates();
        return withMe.map((s) => asReminder(s, dates, quiet));
      },
      myName: local ? local[0].toUpperCase() + local.slice(1) : '',
      refresh,
      invite: async (reminderId, name) => {
        try {
          const s = await api.invite(client, reminderId, name);
          setMine((xs) => [...xs.filter((x) => x.reminderId !== reminderId), s]);
          return null;
        } catch (e) {
          return e instanceof api.ShareError
            ? e.message
            : 'Couldn’t reach your account. Check the connection and try again.';
        }
      },
      join: async (code, name) => {
        try {
          const id = await api.join(client, code, name);
          if (!id) return 'That code didn’t work. Check it, or ask for a new one.';
          await refresh();
          return null;
        } catch {
          return 'Couldn’t reach your account. Check the connection and try again.';
        }
      },
      take: (shareId, take, date = today()) => change(shareId, date, { taken: take }),
      tick: async (shareId, done, date = today()) => {
        // The owner ticks their own reminder; the shared tick follows from it.
        const own = mine.find((s) => s.id === shareId);
        if (own) {
          const d = weekDates().indexOf(date);
          const r = reminders.find((x) => x.id === own.reminderId);
          if (r && d >= 0 && r.doneDays.includes(d) !== done) toggleReminder(r.id, d);
          return;
        }
        await change(shareId, date, { done });
      },
      end: async (shareId) => {
        try {
          await api.end(client, shareId);
        } catch {
          return;
        }
        setMine((xs) => xs.filter((s) => s.id !== shareId));
        setWithMe((xs) => xs.filter((s) => s.id !== shareId));
      },
    };
  }, [userId, loadedFor, session, mine, withMe, reminders, refresh, change, toggleReminder]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
