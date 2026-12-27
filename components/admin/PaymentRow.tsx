import Link from "next/link";
import { dateFmt } from "@/lib/course-meta";
import { Person, Status, type StatusState } from "@/components/kit/ui";

/** Razorpay's payment statuses in plain words */
const states: Record<string, { state: StatusState; label: string }> = {
  captured: { state: "on", label: "Paid" },
  authorized: { state: "half", label: "On hold" },
  created: { state: "half", label: "Started" },
  refunded: { state: "off", label: "Refunded" },
  failed: { state: "alert", label: "Failed" },
  chargeback: { state: "alert", label: "Taken back by bank" },
};
const methods: Record<string, string> = { upi: "UPI", card: "Card", netbanking: "Net banking", wallet: "Wallet", emandate: "Bank mandate" };

export type PaymentItem = { id: string; amountPaise: number; status: string; method: string | null; paidAt: Date; planName: string | null };

/** One charge. With `person` it links to the student (lists of everyone's payments). */
export function PaymentRow({ payment: p, person }: { payment: PaymentItem; person?: { id: string; name: string; image: string | null } }) {
  const s = states[p.status] ?? { state: "off" as const, label: p.status };
  const detail = [p.planName, p.method ? (methods[p.method] ?? p.method) : null].filter(Boolean).join(" · ");
  const row = "flex items-center gap-x-4 gap-y-1 px-5 py-3 text-[14px]";
  const body = (
    <>
      {person && <Person name={person.name} image={person.image} />}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{person ? person.name : dateFmt.format(p.paidAt)}</span>
        <span className="block truncate text-[13px] text-muted">{detail || "Plan"}</span>
      </span>
      {person && <span className="hidden w-28 text-[13px] text-muted sm:block">{dateFmt.format(p.paidAt)}</span>}
      <span className="flex shrink-0 flex-col items-end sm:w-44 sm:flex-row sm:items-center sm:justify-between">
        <Status state={s.state}>{s.label}</Status>
        <span className={`font-medium ${p.status === "captured" ? "" : "text-muted"}`}>₹{(p.amountPaise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</span>
      </span>
    </>
  );
  return (
    <li>
      {person ? (
        <Link href={`/admin/students/${person.id}`} className={`${row} transition-colors hover:bg-surface-2/60`}>
          {body}
        </Link>
      ) : (
        <div className={row}>{body}</div>
      )}
    </li>
  );
}
