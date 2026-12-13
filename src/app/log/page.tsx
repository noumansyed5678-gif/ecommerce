import type { Metadata } from "next";
import LogView from "./LogView";

export const metadata: Metadata = { title: "Log a workout · Gym Tracker" };

export default function LogPage() {
  return <LogView />;
}
