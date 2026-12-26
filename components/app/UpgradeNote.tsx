import Link from "next/link";
import { requireUser } from "@/lib/session";
import { getAccess } from "@/lib/access";
import { button } from "@/components/kit/styles";
import FootLink from "./FootLink";

/** Bottom of the sidebar: how to get a plan, for students without one, and the way back for the admin */
export default async function UpgradeNote() {
  const user = await requireUser();
  if (user.role === "admin") return <FootLink href="/admin" icon="admin" label="Back to admin" />;
  const { tier } = await getAccess(user.id);
  if (tier) return null;
  return (
    <div className="border-t border-line p-5">
      <p className="text-[14px] font-medium">You&apos;re on the free plan</p>
      <p className="mt-1 text-[13px] leading-relaxed text-muted">Get a plan to open every module.</p>
      <Link href="/billing" className={`${button("primary", "sm")} mt-3 w-full`}>
        See plans
      </Link>
    </div>
  );
}
