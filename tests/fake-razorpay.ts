import { createHmac } from "node:crypto";
import type { RazorpayDowntime, RazorpayInvoice, RazorpayPayment, RazorpaySubscription } from "@/lib/razorpay";

/**
 * A pretend Razorpay for the payment tests. It answers our server's requests from memory, the way the real one does
 * (statuses, bills, error texts), so every case can be tried in a second and without the internet.
 */

const DAY = 24 * 60 * 60 * 1000;
const unix = (ms: number) => Math.floor(ms / 1000);
type Payment = RazorpayPayment & { invoice_id: string; refund_status: string | null };

export class FakeRazorpay {
  subs = new Map<string, RazorpaySubscription & { expire_by: number | null }>();
  payments = new Map<string, Payment>();
  invoices: RazorpayInvoice[] = [];
  /** Ways to pay that have problems */
  downtimes: RazorpayDowntime[] = [];
  /** Every request, e.g. "POST /subscriptions" */
  calls: string[] = [];
  /** Requests whose path contains one of these fail */
  broken: { path: string; status: number; description?: string }[] = [];
  /** Requests that work at Razorpay, but whose answer never reaches us (the connection drops, or it takes too long) */
  lost: string[] = [];
  /** Requests that are answered with something that isn't JSON, although the status says 200 */
  garbage: string[] = [];
  /** Runs before every answer, for things that happen at the same moment */
  meanwhile?: (request: string) => void | Promise<unknown>;
  /** Counts on for the whole run, because ids are unique at Razorpay too */
  private static n = 0;

  constructor(
    private keySecret: string,
    private webhookSecret: string,
  ) {}

  private id = (prefix: string) => `${prefix}_${String(++FakeRazorpay.n).padStart(14, "0")}`;

  /** The student pays in the checkout window. Returns what the browser hands to our site. */
  pay(subId: string, { at = Date.now(), signWith = this.keySecret } = {}) {
    const sub = this.subs.get(subId)!;
    if (sub.status !== "created") throw new Error(`Razorpay refuses this payment: the subscription is ${sub.status}`);
    const p = this.charge(subId, at);
    return { razorpay_payment_id: p.id, razorpay_subscription_id: subId, razorpay_signature: createHmac("sha256", signWith).update(`${p.id}|${subId}`).digest("hex") };
  }

  /** Money is taken for one more month: a paid bill, a payment, and the next billing cycle */
  charge(subId: string, at = Date.now()) {
    const sub = this.subs.get(subId)!;
    const [start, end] = [unix(at), unix(at + 30 * DAY)];
    const payment: Payment = { id: this.id("pay"), amount: 99900, amount_refunded: 0, refund_status: null, currency: "INR", status: "captured", method: "card", created_at: start, invoice_id: this.id("inv") };
    this.payments.set(payment.id, payment);
    this.invoices.push({ id: payment.invoice_id, subscription_id: subId, payment_id: payment.id, status: "paid", amount: 99900, amount_paid: 99900, currency: "INR", billing_start: start, billing_end: end, paid_at: start });
    Object.assign(sub, { status: "active", current_start: start, current_end: end, paid_count: sub.paid_count + 1 });
    return payment;
  }

  /** The renewal fails. The worst case for us: Razorpay already names the next, unpaid month as the current one. */
  failRenewal(subId: string) {
    const sub = this.subs.get(subId)!;
    this.invoices.push({ id: this.id("inv"), subscription_id: subId, payment_id: null, status: "issued", amount: 99900, amount_paid: 0, currency: "INR", billing_start: sub.current_end, billing_end: sub.current_end! + 30 * 86400, paid_at: null });
    Object.assign(sub, { status: "pending", current_start: sub.current_end, current_end: sub.current_end! + 30 * 86400 });
  }

  /** A payment that doesn't go through, with Razorpay's reason */
  fail(subId: string, reason: string, method = "upi", at = Date.now()) {
    const payment: Payment = { id: this.id("pay"), amount: 99900, amount_refunded: 0, refund_status: null, currency: "INR", status: "failed", method, created_at: unix(at), invoice_id: this.id("inv"), error_code: "BAD_REQUEST_ERROR", error_description: "Payment failed", error_reason: reason };
    this.payments.set(payment.id, payment);
    this.invoices.push({ id: payment.invoice_id, subscription_id: subId, payment_id: null, status: "issued", amount: 99900, amount_paid: 0, currency: "INR", billing_start: null, billing_end: null, paid_at: null });
    return payment;
  }

  refund(paymentId: string, amount = 99900) {
    const p = this.payments.get(paymentId)!;
    p.amount_refunded = amount;
    p.refund_status = amount >= p.amount ? "full" : "partial";
    if (amount >= p.amount) p.status = "refunded";
  }

  /** A webhook as Razorpay sends it. `copy` freezes what the payment looked like then. */
  webhook(event: string, { sub, payment, eventId = this.id("evt"), signWith = this.webhookSecret, more = {}, notes }: { sub?: string; payment?: Payment; more?: object; notes?: object; eventId?: string; signWith?: string }) {
    const body = JSON.stringify({ event, payload: { ...(sub && { subscription: { entity: { id: sub, notes } } }), ...(payment && { payment: { entity: payment } }), ...more } });
    return () =>
      new Request("http://localhost/api/webhooks/razorpay", {
        method: "POST",
        body,
        headers: { "x-razorpay-signature": createHmac("sha256", signWith).update(body).digest("hex"), "x-razorpay-event-id": eventId },
      });
  }

  /** Stands in for the global fetch */
  fetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const request = `${init?.method ?? "GET"} ${new URL(String(input)).pathname.replace("/v1", "")}`;
    await this.meanwhile?.(request);
    const answer = await this.answer(input, init);
    if (this.lost.some((l) => request.includes(l))) throw new TypeError("fetch failed");
    if (this.garbage.some((l) => request.includes(l))) return new Response("<html>Bad gateway</html>");
    return answer;
  };

  private answer = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = new URL(String(input));
    if (url.hostname !== "api.razorpay.com") throw new Error(`Unexpected request to ${url.hostname}`);
    const path = url.pathname.replace("/v1", "");
    const method = init?.method ?? "GET";
    this.calls.push(`${method} ${path}`);
    await new Promise((r) => setTimeout(r, 5));
    const fault = this.broken.find((b) => `${method} ${path}`.includes(b.path));
    if (fault?.status === 0) throw new TypeError("fetch failed");
    if (fault) return this.error(fault.status, fault.description ?? "Something went wrong");

    const body = init?.body ? JSON.parse(String(init.body)) : {};
    const [, kind, id, action] = path.split("/");
    if (kind === "subscriptions" && method === "POST" && !id) {
      const sub = { id: this.id("sub"), plan_id: body.plan_id, status: "created", current_start: null, current_end: null, ended_at: null, charge_at: null, paid_count: 0, notes: body.notes, expire_by: body.expire_by ?? null };
      this.subs.set(sub.id, sub);
      return Response.json(sub);
    }
    if (kind === "subscriptions") {
      const sub = this.subs.get(id!);
      if (!sub) return this.error(400, "The ID provided is invalid or could not be found.");
      if (action === "cancel") {
        if (["cancelled", "expired", "completed"].includes(sub.status)) return this.error(400, `Subscription is not cancellable in ${sub.status} status.`);
        if (body.cancel_at_cycle_end) return this.error(400, "The tests expect plans to be cancelled at once");
        Object.assign(sub, { status: "cancelled", ended_at: unix(Date.now()) });
      }
      return Response.json({ ...sub });
    }
    if (kind === "invoices" && id) return Response.json(this.invoices.find((i) => i.id === id));
    if (kind === "invoices") {
      const items = this.invoices.filter((i) => i.subscription_id === url.searchParams.get("subscription_id"));
      return Response.json({ count: items.length, items });
    }
    if (kind === "payments" && id === "downtimes") return Response.json({ items: this.downtimes.filter((d) => d.method === url.searchParams.get("method")) });
    if (kind === "payments") {
      const p = this.payments.get(id!);
      if (!p || p.created_at * 1000 < Date.now() - 180 * DAY) return this.error(400, "Payment older than 180 days, please use reports");
      return Response.json({ ...p });
    }
    throw new Error(`The pretend Razorpay doesn't know ${method} ${path}`);
  };

  private error = (status: number, description: string) => Response.json({ error: { code: "BAD_REQUEST_ERROR", description } }, { status });
}
