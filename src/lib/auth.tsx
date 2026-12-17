"use client";

import type { Session } from "@supabase/supabase-js";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { supabase } from "./supabase";
import { clearLocalData, syncWorkouts } from "./workouts";

/** A signed-in user's role; `null` for a normal user. */
export type Role = "admin" | "reader" | null;

type AuthState = {
  /** `undefined` while checking for a saved sign-in. */
  session: Session | null | undefined;
  /** `undefined` while loading the signed-in user's role. */
  role: Role | undefined;
  /** Loads the role again, after it was changed. */
  refreshRole: () => Promise<void>;
};

const AuthContext = createContext<AuthState>({
  session: undefined,
  role: undefined,
  refreshRole: async () => {},
});

export const useSession = () => useContext(AuthContext).session;
export const useRole = () => useContext(AuthContext).role;
export const useRefreshRole = () => useContext(AuthContext).refreshRole;

const PUBLIC_PATHS = ["/login"];
/** The only pages a reader (view-only account) can open. */
const READER_PATHS = ["/admin", "/account"];

async function fetchRole(userId: string): Promise<Role> {
  const { data } = await supabase()
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .maybeSingle();
  const role = data?.role;
  return role === "admin" || role === "reader" ? role : null;
}

/**
 * Keeps track of who is signed in and their role, sends signed-out
 * visitors to /login and readers to /admin, and loads the signed-in
 * person's workouts from Supabase. The database enforces the same rules;
 * this only decides which pages to show.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(
    undefined,
  );
  const [roleFor, setRoleFor] = useState<{ userId: string; role: Role }>();
  const router = useRouter();
  const pathname = usePathname();
  const userId = session?.user.id;

  useEffect(() => {
    const sb = supabase();
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((event, s) => {
      if (event === "SIGNED_OUT") clearLocalData();
      setSession(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!userId) return;
    let live = true;
    fetchRole(userId).then((role) => {
      if (live) setRoleFor({ userId, role });
    });
    return () => {
      live = false;
    };
  }, [userId]);

  const role: Role | undefined = !userId
    ? null
    : roleFor?.userId === userId
      ? roleFor.role
      : undefined;

  const refreshRole = useCallback(async () => {
    if (userId) setRoleFor({ userId, role: await fetchRole(userId) });
  }, [userId]);

  // Load this person's workouts once we know they can log them.
  // Readers can't save anything, so they don't sync.
  const syncs = Boolean(userId) && role !== undefined && role !== "reader";
  useEffect(() => {
    if (syncs && userId) syncWorkouts(userId);
  }, [syncs, userId]);

  const isPublic = PUBLIC_PATHS.includes(pathname);
  const readerBlocked =
    role === "reader" && !isPublic && !READER_PATHS.includes(pathname);
  useEffect(() => {
    if (session === null && !isPublic) router.replace("/login");
    else if (session && isPublic) router.replace("/");
    else if (readerBlocked) router.replace("/admin");
  }, [session, isPublic, readerBlocked, router]);

  // Show nothing until we know whether the visitor may see this page.
  // (Each page sets `instant = false`, since it waits for this check.)
  const allowed =
    session === undefined
      ? false
      : session === null
        ? isPublic
        : !isPublic && role !== undefined && !readerBlocked;

  return (
    <AuthContext.Provider value={{ session, role, refreshRole }}>
      {allowed ? children : <main className="flex-1" aria-busy="true" />}
    </AuthContext.Provider>
  );
}
