"use client";

import type { Session } from "@supabase/supabase-js";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "./supabase";
import { clearLocalData, syncWorkouts } from "./workouts";

/** `undefined` while checking for a saved sign-in. */
const SessionContext = createContext<Session | null | undefined>(undefined);

export const useSession = () => useContext(SessionContext);


const PUBLIC_PATHS = ["/login"];

/**
 * Keeps track of who is signed in, sends signed-out visitors to /login,
 * and loads the signed-in person's workouts from Supabase.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(
    undefined,
  );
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

  // Load this person's workouts whenever someone signs in.
  useEffect(() => {
    if (userId) syncWorkouts(userId);
  }, [userId]);

  const isPublic = PUBLIC_PATHS.includes(pathname);
  useEffect(() => {
    if (session === null && !isPublic) router.replace("/login");
    if (session && isPublic) router.replace("/");
  }, [session, isPublic, router]);

  // Show nothing until we know whether the visitor may see this page.
  // (Each page sets `instant = false`, since it waits for this check.)
  const allowed = session === undefined ? false : session ? !isPublic : isPublic;

  return (
    <SessionContext.Provider value={session}>
      {allowed ? children : <main className="flex-1" aria-busy="true" />}
    </SessionContext.Provider>
  );
}
