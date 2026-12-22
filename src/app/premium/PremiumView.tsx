"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  confirmPayment,
  fetchPayments,
  fetchPlans,
  fetchPremiumUntil,
  fmtMoney,
  startCheckout,
  type Payment,
  type PaymentStatus,
  type Plan,
} from "@shared/payments";
import { BackIcon } from "@/components/icons";
import { useSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { fmtDate } from "@/lib/workouts";

type Data = { plans: Plan[]; payments: Payment[]; until: string | null };
type Message = { tone: "good" | "bad" | "wait"; text: string };

const RESULT: Record<PaymentStatus, Message> = {
  paid: { tone: "good", text: "Payment received. Premium is active." },
  failed: {
    tone: "bad",
    text: "The payment didn't go through, and Premium wasn't added.",
  },
  pending: {
    tone: "wait",
    text: "Your payment is still being processed. Check again in a minute.",
  },
  refunded: { tone: "wait", text: "This payment was refunded." },
};

const STATUS_LABEL: Record<PaymentStatus, string> = {
  paid: "Paid",
  failed: "Not completed",
  pending: "Waiting",
  refunded: "Refunded",
};

const TONE = { good: "text-accent", bad: "text-[#ff8a7a]", wait: "text-fg" };

const errorText = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong. Please try again.";

export default function PremiumView() {
  const userId = useSession()?.user.id;
  const router = useRouter();
  // MyFatoorah adds this when it sends people back here after paying.
  const paymentId = useSearchParams().get("paymentId");

  const [data, setData] = useState<Data | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [confirming, setConfirming] = useState(Boolean(paymentId));
  const [busyPlan, setBusyPlan] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    const sb = supabase();
    try {
      const [plans, payments, until] = await Promise.all([
        fetchPlans(sb),
        fetchPayments(sb, userId),
        fetchPremiumUntil(sb, userId),
      ]);
      setData({ plans, payments, until });
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    }
  }, [userId]);

  const check = useCallback(
    async (id: string) => {
      setConfirming(true);
      try {
        const status = await confirmPayment(supabase(), id);
        setMessage(RESULT[status]);
        // Keep the id in the address while undecided, so a reload checks again.
        if (status !== "pending") router.replace("/premium");
      } catch (e) {
        setMessage({ tone: "bad", text: errorText(e) });
      }
      setConfirming(false);
      await load();
    },
    [load, router],
  );

  useEffect(() => {
    if (!userId) return;
    // Started from a timer so the effect itself doesn't set state.
    const t = setTimeout(() => void (paymentId ? check(paymentId) : load()), 0);
    return () => clearTimeout(t);
  }, [userId, paymentId, check, load]);

  // Coming back with the browser's Back button can restore this page as it
  // was, with the button still busy.
  useEffect(() => {
    const reset = (e: PageTransitionEvent) => {
      if (e.persisted) setBusyPlan(null);
    };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  const pay = async (plan: Plan) => {
    setBusyPlan(plan.id);
    setMessage(null);
    try {
      window.location.assign(await startCheckout(supabase(), plan.id));
    } catch (e) {
      setMessage({ tone: "bad", text: errorText(e) });
      setBusyPlan(null);
    }
  };

  return (
    <main className="flex flex-1 flex-col gap-5 px-5 pt-5 pb-6">
      <header className="flex items-center gap-3">
        <Link
          href="/account"
          aria-label="Back to account"
          className="flex size-11 items-center justify-center rounded-full border border-line bg-card hover:border-line-strong"
        >
          <BackIcon />
        </Link>
        <h1 className="font-display text-[30px] font-bold tracking-tight">
          Premium
        </h1>
      </header>

      {confirming ? (
        <p role="status" className="text-sm text-muted">
          Checking your payment…
        </p>
      ) : message ? (
        <div className="flex flex-wrap items-center gap-3">
          <p
            role={message.tone === "bad" ? "alert" : "status"}
            className={`text-sm ${TONE[message.tone]}`}
          >
            {message.text}
          </p>
          {paymentId && message.tone !== "good" && (
            <button
              type="button"
              onClick={() => check(paymentId)}
              className="h-11 rounded-xl border border-line bg-card px-4 text-sm font-semibold hover:border-line-strong"
            >
              Check again
            </button>
          )}
        </div>
      ) : null}

      {loadFailed && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-[#ff8a7a]">
            Couldn&apos;t load your Premium details.
          </p>
          <button
            type="button"
            onClick={load}
            className="h-11 rounded-xl border border-line bg-card px-4 text-sm font-semibold hover:border-line-strong"
          >
            Try again
          </button>
        </div>
      )}

      {data && (
        <>
          <section className="flex flex-col gap-1 rounded-[20px] border border-line bg-card p-4">
            <span className="text-xs text-muted">Your plan</span>
            <span className="text-base font-semibold">
              {data.until ? `Premium until ${fmtDate(data.until)}` : "Free"}
            </span>
          </section>

          {data.plans.map((plan) => (
            <section
              key={plan.id}
              className="flex flex-col gap-3 rounded-[20px] border border-line bg-card p-4"
            >
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-[17px] font-semibold">
                  {plan.name}, {plan.days} days
                </h2>
                <span className="font-display text-xl font-bold">
                  {fmtMoney(plan.amount, plan.currency)}
                </span>
              </div>
              <p className="text-sm">
                A short AI summary after every workout you log.
              </p>
              <p className="text-sm text-muted">
                {data.until
                  ? `Adds ${plan.days} days to the end of your current Premium.`
                  : "One payment. It doesn't renew by itself."}
              </p>
              <button
                type="button"
                onClick={() => pay(plan)}
                disabled={busyPlan !== null || confirming}
                className="h-12 rounded-xl bg-accent text-base font-semibold text-ink hover:brightness-95 disabled:opacity-60"
              >
                {busyPlan === plan.id
                  ? "Opening payment page…"
                  : data.until
                    ? `Add ${plan.days} days`
                    : "Get Premium"}
              </button>
              <p className="text-xs text-muted">
                You&apos;ll pay on MyFatoorah&apos;s secure page. Gym Tracker never
                sees your card details.
              </p>
            </section>
          ))}

          {data.payments.length > 0 && (
            <section className="flex flex-col gap-3 rounded-[20px] border border-line bg-card p-4">
              <h2 className="text-[17px] font-semibold">Payments</h2>
              <ul className="flex flex-col gap-2 text-sm">
                {data.payments.map((p) => (
                  <li key={p.id} className="flex justify-between gap-3">
                    <span className="text-muted">{fmtDate(p.createdAt)}</span>
                    <span>
                      {fmtMoney(p.amount, p.currency)} ·{" "}
                      {STATUS_LABEL[p.status]}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </main>
  );
}
