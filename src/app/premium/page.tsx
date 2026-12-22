import type { Metadata } from "next";
import { Suspense } from "react";
import BottomNav from "@/components/BottomNav";
import PremiumView from "./PremiumView";

// Pages wait for the sign-in check in AuthProvider, so they can't be instant.
export const instant = false;

export const metadata: Metadata = { title: "Premium · Gym Tracker" };

export default function PremiumPage() {
  return (
    <>
      <Suspense fallback={<main className="flex-1" aria-busy="true" />}>
        <PremiumView />
      </Suspense>
      <BottomNav />
    </>
  );
}
