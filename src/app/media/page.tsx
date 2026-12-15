import type { Metadata } from "next";
import BottomNav from "@/components/BottomNav";
import MediaView from "./MediaView";

export const metadata: Metadata = { title: "Media · Gym Tracker" };

export default function MediaPage() {
  return (
    <>
      <MediaView />
      <BottomNav />
    </>
  );
}
