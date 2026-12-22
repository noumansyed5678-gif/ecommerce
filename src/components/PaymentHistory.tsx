"use client";

import { useCallback, useEffect, useState } from "react";
import {
  fmtMoney,
  PAYMENTS_PAGE,
  type Payment,
  type PaymentStatus,
} from "@shared/payments";

const STATUS: Record<PaymentStatus, { label: string; style: string }> = {
  paid: { label: "Paid", style: "bg-accent text-ink" },
  failed: { label: "Not completed", style: "border border-line-strong text-[#ff8a7a]" },
  pending: { label: "Not paid yet", style: "border border-line-strong text-fg" },
  refunded: { label: "Refunded", style: "border border-line-strong text-muted" },
};

const fmtDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const fmtDayTime = (iso: string) =>
  `${fmtDay(iso)}, ${new Date(iso).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;

/**
 * Payments, newest first, a page at a time. `fetchPage` gets the payments
 * made before the given time; keep it the same function between renders.
 */
export default function PaymentHistory({
  fetchPage,
  showPerson = false,
}: {
  fetchPage: (before?: string) => Promise<Payment[]>;
  /** Show who paid, for admins. */
  showPerson?: boolean;
}) {
  const [payments, setPayments] = useState<Payment[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = useCallback(
    async (before?: string) => {
      setBusy(true);
      setFailed(false);
      try {
        const page = await fetchPage(before);
        setPayments((old) => (before ? [...(old ?? []), ...page] : page));
        setHasMore(page.length === PAYMENTS_PAGE);
      } catch {
        setFailed(true);
      }
      setBusy(false);
    },
    [fetchPage],
  );

  useEffect(() => {
    // Started from a timer so the effect itself doesn't set state.
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <section
      aria-labelledby="payments-h"
      aria-busy={busy}
      className="flex flex-col gap-3 rounded-[20px] border border-line bg-card p-4"
    >
      <h2 id="payments-h" className="text-[17px] font-semibold">
        Payment history
      </h2>

      {payments?.length === 0 && (
        <p className="text-sm text-muted">No payments yet.</p>
      )}
      {!payments && !failed && <p className="text-sm text-muted">Loading…</p>}

      {payments && payments.length > 0 && (
        <ul className="flex flex-col divide-y divide-line">
          {payments.map((p) => (
            <li key={p.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
              {showPerson && (
                <span className="truncate text-sm font-semibold">
                  {p.email ?? "Deleted account"}
                </span>
              )}
              <div className="flex items-center justify-between gap-3">
                <span className="text-base">{fmtMoney(p.amount, p.currency)}</span>
                <span className="flex shrink-0 items-center gap-2 text-xs font-semibold">
                  {!p.liveMode && (
                    <span className="font-normal text-muted">Test</span>
                  )}
                  <span className={`rounded-full px-2.5 py-1 ${STATUS[p.status].style}`}>
                    {STATUS[p.status].label}
                  </span>
                </span>
              </div>
              <span className="text-[13px] text-muted">
                {fmtDayTime(p.createdAt)}
                {p.invoiceId && ` · Invoice ${p.invoiceId}`}
              </span>
              {p.status === "paid" && p.periodStart && p.periodEnd && (
                <span className="text-[13px] text-muted">
                  Premium {fmtDay(p.periodStart)} to {fmtDay(p.periodEnd)}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      {failed && (
        <p role="alert" className="text-sm text-[#ff8a7a]">
          Couldn&apos;t load the payments.
        </p>
      )}
      {(failed || hasMore) && (
        <button
          type="button"
          disabled={busy}
          onClick={() => load(payments?.at(-1)?.createdAt)}
          className="h-11 rounded-xl border border-line px-4 text-sm font-semibold hover:border-line-strong disabled:opacity-60"
        >
          {busy ? "Loading…" : failed ? "Try again" : "Show older payments"}
        </button>
      )}
    </section>
  );
}
