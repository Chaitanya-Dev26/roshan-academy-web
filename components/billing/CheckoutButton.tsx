"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/kit/controls";
import { Notice } from "@/components/kit/ui";
import { confirmCheckout, paymentFailed, startCheckout, windowDidNotOpen } from "@/app/(app)/checkout/actions";
import { opensPage, siteAnswers } from "@/lib/reach";

/** Opens Razorpay Checkout (https://razorpay.com/docs/payments/subscriptions/integration-guide/) for one plan. */

type RazorpayResponse = { razorpay_payment_id: string; razorpay_subscription_id: string; razorpay_signature: string };
type RazorpayInstance = { open(): void; on(event: "payment.failed", cb: (r: { error?: { description?: string; metadata?: { payment_id?: string } } }) => void): void };
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

const CHECKOUT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

let loading: Promise<void> | null = null;
function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = CHECKOUT_SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loading = null;
      reject(new Error("Razorpay Checkout failed to load"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

const wait = (ms: number) => new Promise<null>((r) => setTimeout(() => r(null), ms));
/** Until the payment window is open. Our server gives up on Razorpay much sooner, so then it's the connection. */
const OPEN_LIMIT_MS = 30_000;
/** For our answer after paying. Billing looks again anyway. */
const CONFIRM_LIMIT_MS = 12_000;

export function CheckoutButton({ planSlug, label }: { planSlug: string; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"" | "opening" | "confirming" | "offline">("");
  const [error, setError] = useState("");
  const paid = useRef(false);

  /** Billing asks Razorpay itself and shows the real state, so that's where a paid checkout always ends */
  function toBilling() {
    router.push("/billing?welcome=1");
    router.refresh(); // the menu shows the plan too, and it isn't loaded again by going to another page
  }

  /** For Admin → Problems. Without a connection it can't arrive, and that's fine. */
  const tellBlocked = () => {
    if (!window.Razorpay) windowDidNotOpen(planSlug).catch(() => undefined);
  };

  async function onClick() {
    setError("");
    setBusy("opening");
    try {
      const opened = await Promise.race([Promise.all([startCheckout(planSlug), loadCheckout()]), wait(OPEN_LIMIT_MS)]);
      if (!opened) {
        tellBlocked();
        setError("This is taking too long, and nothing was charged. Check your connection, reload this page and try again.");
        setBusy("");
        return;
      }
      const [ticket] = opened;
      if (!ticket.ok) {
        if (ticket.toBilling) return toBilling();
        setError(ticket.error);
        setBusy("");
        return;
      }
      if (!window.Razorpay) throw new Error("Razorpay Checkout unavailable");
      const rzp = new window.Razorpay({
        key: ticket.keyId,
        subscription_id: ticket.subscriptionId,
        name: "Roshan Trading Academy",
        description: ticket.description,
        prefill: ticket.prefill,
        theme: { color: "#0a0a0a" },
        handler: async (response: RazorpayResponse) => {
          paid.current = true;
          setError("");
          setBusy("confirming");
          // They've paid, so never leave them on a page with a Pay button: not after an error, and not while waiting
          let loggedOut = false;
          const confirmed = await Promise.race([confirmCheckout(response).catch((e) => ((loggedOut = opensPage(e)), null)), wait(CONFIRM_LIMIT_MS)]);
          if (loggedOut) return; // the login page is opening, and leads to Billing
          // Going to Billing without a connection would end on the browser's "no internet" page
          while (!confirmed && !(await siteAnswers())) {
            setBusy("offline");
            await wait(2000);
          }
          toBilling();
        },
        modal: { ondismiss: () => !paid.current && setBusy("") },
      });
      rzp.on("payment.failed", (r) => {
        setError(r.error?.description ?? "The payment failed. You can try again.");
        const id = r.error?.metadata?.payment_id;
        if (id) paymentFailed(ticket.subscriptionId, id).catch(() => undefined);
      });
      rzp.open();
    } catch (e) {
      if (opensPage(e)) return; // logged out: the login page is opening, and leads back here
      tellBlocked();
      setError("Couldn't open the payment window. Check your connection and try again.");
      setBusy("");
    }
  }

  return (
    <div className="space-y-4">
      {error && <Notice tone="error">{error}</Notice>}
      {busy === "offline" && (
        <Notice>
          <span className="font-medium">You&apos;re offline, but your payment isn&apos;t lost.</span> Keep this page open. Your plan opens as soon as you&apos;re connected again.
        </Notice>
      )}
      <Button variant="primary" size="lg" onClick={onClick} pending={busy !== ""} className="w-full">
        {busy === "confirming" ? "Confirming payment…" : busy === "offline" ? "Waiting for your connection…" : label}
      </Button>
    </div>
  );
}
