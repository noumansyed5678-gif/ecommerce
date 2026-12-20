import type { Session } from '@supabase/supabase-js';
import { useQuery } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { fetchRole, type Role } from '@shared/api';
import { keys, queryClient } from '@/lib/query';
import { supabase } from '@/lib/supabase';
import { useDraftStore } from '@/features/workouts/draftStore';

type AuthState = {
  /** `undefined` while reading the saved sign-in. */
  session: Session | null | undefined;
  /** `undefined` while loading the signed-in person's role. */
  role: Role | undefined;
};

const AuthContext = createContext<AuthState>({ session: undefined, role: undefined });

/**
 * Who is signed in, and their role. The layout uses this to decide which
 * screens exist; the database enforces the same rules on every request.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const userId = session?.user.id;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'SIGNED_OUT') {
        // Nothing of the last person's stays on the device.
        queryClient.clear();
        useDraftStore.getState().reset();
      }
      setSession(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const roleQuery = useQuery({
    queryKey: keys.role(userId ?? ''),
    queryFn: () => fetchRole(supabase, userId!),
    enabled: Boolean(userId),
    staleTime: 5 * 60_000,
  });

  // A role that can't be loaded counts as a normal user: the safe default.
  const role: Role | undefined = !userId
    ? null
    : roleQuery.isError
      ? null
      : roleQuery.data;

  return <AuthContext.Provider value={{ session, role }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

/** The signed-in user's id. Only for screens behind the sign-in guard. */
export function useUserId(): string {
  const id = useContext(AuthContext).session?.user.id;
  if (!id) throw new Error('useUserId used on a screen without a signed-in user');
  return id;
}
