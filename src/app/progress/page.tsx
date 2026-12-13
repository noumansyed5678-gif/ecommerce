import type { Metadata } from "next";
import BottomNav from "@/components/BottomNav";
import ProgressView from "./ProgressView";

export const metadata: Metadata = { title: "Progress · Gym Tracker" };

export default function ProgressPage() {
  return (
    <>
      <ProgressView />
      <BottomNav />
    </>
  );
}
