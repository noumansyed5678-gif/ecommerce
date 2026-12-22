"use client";

import Link from "next/link";
import { BackIcon } from "@/components/icons";
import PaymentHistory from "@/components/PaymentHistory";
import { listPayments } from "@/lib/admin";
import { useRole } from "@/lib/auth";

export default function AdminPaymentsView() {
  const isAdmin = useRole() === "admin";
  return (
    <main className="flex flex-1 flex-col gap-5 px-5 pt-5 pb-6">
      <header className="flex items-center gap-3">
        <Link
          href={isAdmin ? "/admin" : "/account"}
          aria-label="Back"
          className="flex size-11 items-center justify-center rounded-full border border-line bg-card hover:border-line-strong"
        >
          <BackIcon />
        </Link>
        <h1 className="font-display text-[30px] font-bold tracking-tight">
          Payments
        </h1>
      </header>
      {isAdmin ? (
        <PaymentHistory fetchPage={listPayments} showPerson />
      ) : (
        <p className="rounded-[20px] border border-line bg-card p-4 text-sm text-muted">
          This page is for admins only.
        </p>
      )}
    </main>
  );
}
