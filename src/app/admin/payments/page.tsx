import type { Metadata } from "next";
import BottomNav from "@/components/BottomNav";
import AdminPaymentsView from "./AdminPaymentsView";

// Pages wait for the sign-in check in AuthProvider, so they can't be instant.
export const instant = false;

export const metadata: Metadata = { title: "Payments · Gym Tracker" };

export default function AdminPaymentsPage() {
  return (
    <>
      <AdminPaymentsView />
      <BottomNav />
    </>
  );
}
