"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/kit/controls";
import { Notice } from "@/components/kit/ui";
import { confirmCheckout, startCheckout } from "@/app/(app)/checkout/actions";

/** Opens Razorpay Checkout (https://razorpay.com/docs/payments/subscriptions/integration-guide/) for one plan. */

type RazorpayResponse = { razorpay_payment_id: string; razorpay_subscription_id: string; razorpay_signature: string };
type RazorpayInstance = { open(): void; on(event: "payment.failed", cb: (r: { error?: { description?: string } }) => void): void };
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

export function CheckoutButton({ planSlug, label }: { planSlug: string; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"" | "opening" | "confirming">("");
  const [error, setError] = useState("");

  async function onClick() {
    setError("");
    setBusy("opening");
    try {
      const [ticket] = await Promise.all([startCheckout(planSlug), loadCheckout()]);
      if (!ticket.ok) {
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
          setBusy("confirming");
          const result = await confirmCheckout(response);
          if (result.ok) {
            router.push("/billing?welcome=1");
          } else {
            setError(result.error);
            setBusy("");
          }
        },
        modal: { ondismiss: () => setBusy("") },
      });
      rzp.on("payment.failed", (r) => setError(r.error?.description ?? "The payment failed. You can try again."));
      rzp.open();
    } catch {
      setError("Couldn't open the payment window. Check your connection and try again.");
      setBusy("");
    }
  }

  return (
    <div className="space-y-4">
      {error && <Notice tone="error">{error}</Notice>}
      <Button variant="primary" size="lg" onClick={onClick} pending={busy !== ""} className="w-full">
        {busy === "confirming" ? "Confirming payment…" : label}
      </Button>
    </div>
  );
}
