import Link from "next/link";
import { requireUser } from "@/lib/session";
import { getAccess } from "@/lib/access";

/** Bottom of the sidebar, for students without a plan */
export default async function UpgradeNote() {
  const user = await requireUser();
  const { tier } = await getAccess(user.id);
  if (tier) return null;
  return (
    <div className="border-t border-line p-6">
      <p className="text-[14px] font-medium">You&apos;re on the free plan</p>
      <p className="mt-1 text-[13px] leading-relaxed text-muted">Get a plan to open every module.</p>
      <Link href="/billing" className="mt-3 inline-block text-[13px] font-medium text-accent hover:underline">
        See plans
      </Link>
    </div>
  );
}
