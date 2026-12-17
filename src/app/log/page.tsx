import type { Metadata } from "next";
import LogView from "./LogView";

// Pages wait for the sign-in check in AuthProvider, so they can't be instant.
export const instant = false;

export const metadata: Metadata = { title: "Log a workout · Gym Tracker" };

export default function LogPage() {
  return <LogView />;
}
