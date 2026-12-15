import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { usePlan } from '../store';
import { useAuth } from './Auth';
import { supabase } from './client';
import { applyMeta, fromRows, hasRows, toRows } from './rows';
import { diffRows, partialOf, pullAll, pushChanges, snapshot, type Synced } from './engine';
import { stripMeta } from './dated';
import { loadSynced, saveSynced, withPending } from './offline';

export type SyncStatus = 'off' | 'syncing' | 'synced' | 'error';
const Ctx = createContext<SyncStatus>('off');
export const useSyncStatus = () => useContext(Ctx);

/**
 * Keeps the plan on the phone and in Supabase the same while someone is signed in.
 * First sign-in with an empty account uploads what is on the phone; otherwise the account wins,
 * except for edits made on this phone that never reached it (offline), which are kept and sent.
 * When the account can't be reached it tries again, less often each time, and when the app comes back.
 */
export function SyncProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const { dated, setDated, ready } = usePlan();
  const userId = session?.user.id ?? null;
  const [status, setStatus] = useState<SyncStatus>('off');
  const [pulled, setPulled] = useState<string | null>(null);
  const synced = useRef<Synced>({});
  const datedRef = useRef(dated);
  useEffect(() => {
    datedRef.current = dated;
  });
  const busy = useRef(false);
  const again = useRef(false);

  // Offline: try again after 5 s, 10 s, 20 s… up to a minute, and whenever the app is opened.
  const [pullTry, setPullTry] = useState(0);
  const [pushTry, setPushTry] = useState(0);
  const fails = useRef(0);
  const retry = useRef<ReturnType<typeof setTimeout> | null>(null);
  const failed = (bump: (f: (n: number) => number) => void) => {
    setStatus('error');
    if (retry.current) clearTimeout(retry.current);
    const wait = Math.min(60_000, 5_000 * 2 ** fails.current);
    fails.current += 1;
    retry.current = setTimeout(() => bump((n) => n + 1), wait);
  };
  const ok = () => {
    fails.current = 0;
    if (retry.current) clearTimeout(retry.current);
    retry.current = null;
  };
  const state = useRef({ status, pulled, userId });
  useEffect(() => {
    state.current = { status, pulled, userId };
  });
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      const { status: st, pulled: p, userId: u } = state.current;
      if (s !== 'active' || !u || st !== 'error') return;
      fails.current = 0;
      if (p !== u) setPullTry((n) => n + 1);
      else setPushTry((n) => n + 1);
    });
    return () => {
      sub.remove();
      if (retry.current) clearTimeout(retry.current);
    };
  }, []);

  // Pull once per sign-in.
  useEffect(() => {
    if (!supabase || !userId || !ready) return;
    let live = true;
    const uid = userId;
    Promise.all([pullAll(supabase), loadSynced(uid)])
      .then(([db, saved]) => {
        if (!live) return;
        ok();
        if (hasRows(db)) {
          const remote = fromRows(db);
          synced.current = snapshot(toRows(remote));
          void saveSynced(uid, synced.current);
          setDated((d) => {
            const next = saved ? withPending(d, remote, saved) : remote;
            return {
              ...next,
              settings: {
                ...next.settings,
                timeZone: next.settings.timeZone ?? d.settings.timeZone,
              },
            };
          });
        } else {
          synced.current = {};
          setDated(stripMeta);
        }
        setPulled(uid);
      })
      .catch(() => live && failed(setPullTry));
    return () => {
      live = false;
      setPulled(null);
    };
  }, [userId, ready, setDated, pullTry]);

  // Push local changes, a moment after they stop.
  useEffect(() => {
    if (!supabase || !userId || pulled !== userId) return;
    const client = supabase;
    const timer = setTimeout(async function run() {
      if (busy.current) {
        again.current = true;
        return;
      }
      busy.current = true;
      try {
        const changes = diffRows(toRows(datedRef.current), synced.current);
        if (!changes.add.length && !changes.change.length && !changes.remove.length) {
          ok();
          setStatus('synced');
          return;
        }
        setStatus('syncing');
        const res = await pushChanges(client, userId, changes, synced.current);
        synced.current = res.synced;
        setDated((d) => applyMeta(d, res.metas));
        if (res.conflict) {
          // Changed somewhere else since we read it: take the account's version.
          const remote = fromRows(await pullAll(client));
          synced.current = snapshot(toRows(remote));
          setDated(() => remote);
        }
        void saveSynced(userId, synced.current);
        ok();
        setStatus('synced');
      } catch (e) {
        // Keep what got through, so the next try only sends the rest.
        const got = partialOf(e);
        if (got) {
          synced.current = got.synced;
          setDated((d) => applyMeta(d, got.metas));
          void saveSynced(userId, synced.current);
        }
        failed(setPushTry);
      } finally {
        busy.current = false;
        if (again.current) {
          again.current = false;
          void run();
        }
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [dated, userId, pulled, setDated, pushTry]);

  return <Ctx.Provider value={userId ? status : 'off'}>{children}</Ctx.Provider>;
}
