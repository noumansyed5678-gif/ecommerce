import type { Metadata } from "next";
import BottomNav from "@/components/BottomNav";
import ProgressView from "./ProgressView";

// Pages wait for the sign-in check in AuthProvider, so they can't be instant.
export const instant = false;

export const metadata: Metadata = { title: "Progress · Gym Tracker" };

export default function ProgressPage() {
  return (
    <>
      <ProgressView />
      <BottomNav />
    </>
  );
}
