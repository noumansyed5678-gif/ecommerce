import type { Metadata } from "next";
import BottomNav from "@/components/BottomNav";
import MediaView from "./MediaView";

// Pages wait for the sign-in check in AuthProvider, so they can't be instant.
export const instant = false;

export const metadata: Metadata = { title: "Media · Gym Tracker" };

export default function MediaPage() {
  return (
    <>
      <MediaView />
      <BottomNav />
    </>
  );
}
