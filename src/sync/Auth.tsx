import type { Session } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import { supabase } from './client';
import { forgetSynced } from './offline';

type AuthValue = {
  /** False when no Supabase project is configured. */
  enabled: boolean;
  ready: boolean;
  session: Session | null;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  /** Delete the account and everything saved in it. Returns what went wrong, or null. */
  deleteAccount: () => Promise<string | null>;
};

const Ctx = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabase);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    const app = AppState.addEventListener('change', (s) => {
      if (s === 'active') supabase!.auth.startAutoRefresh();
      else supabase!.auth.stopAutoRefresh();
    });
    return () => {
      data.subscription.unsubscribe();
      app.remove();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) return 'Sign-in is not set up yet.';
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    return error ? error.message : null;
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    if (!supabase) return 'Sign-in is not set up yet.';
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
    if (error) return error.message;
    // With email confirmation on, there is no session until the link in the email is opened.
    return data.session ? null : 'Check your email to confirm your address, then sign in.';
  }, []);

  const signOut = useCallback(async () => {
    await supabase?.auth.signOut();
  }, []);

  const userId = session?.user.id;
  const deleteAccount = useCallback(async () => {
    if (!supabase || !userId) return 'You are not signed in.';
    const { error } = await supabase.rpc('delete_my_account');
    if (error)
      return 'Could not delete your account right now. Check your connection and try again.';
    await forgetSynced(userId);
    // The account is gone, so only this phone's session is left to clear.
    await supabase.auth.signOut({ scope: 'local' });
    return null;
  }, [userId]);

  const value = useMemo(
    () => ({ enabled: !!supabase, ready, session, signIn, signUp, signOut, deleteAccount }),
    [ready, session, signIn, signUp, signOut, deleteAccount],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth must be used inside AuthProvider');
  return v;
}
