import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { and, desc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { account, session } from "@/db/schema";
import { getSession, requireUser } from "@/lib/session";
import { dateFmt } from "@/lib/course-meta";
import { MAX_DEVICES } from "@/lib/device-limit";
import { Card, PageSkeleton } from "@/components/admin/AdminUI";
import { ActionButton } from "@/components/admin/ContentForms";
import { NameForm, PasswordForm } from "@/components/account/AccountForms";
import { changePassword, revokeDevice, revokeOtherDevices, updateName } from "./actions";

export const metadata: Metadata = { title: "Account" };

export default function AccountPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Account />
    </Suspense>
  );
}

/** "Chrome on macOS" from a user-agent string. Rough on purpose: it's only a hint for the student. */
function deviceName(ua: string | null) {
  if (!ua) return "Unknown device";
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} on ${os}` : browser;
}

/** Hide empty or local addresses (e.g. "::1" or all zeros on localhost); they mean nothing to a student */
function shownIp(ip: string | null) {
  if (!ip || /^[0:.]*$/.test(ip) || ip === "::1" || ip.startsWith("127.") || ip.startsWith("::ffff:127.")) return null;
  return ip;
}

const timeFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

async function Account() {
  const user = await requireUser("/account");
  const current = await getSession();
  const [devices, [credential]] = await Promise.all([
    db
      .select({ id: session.id, userAgent: session.userAgent, ipAddress: session.ipAddress, createdAt: session.createdAt, updatedAt: session.updatedAt })
      .from(session)
      .where(and(eq(session.userId, user.id), gt(session.expiresAt, new Date())))
      .orderBy(desc(session.updatedAt)),
    db.select({ id: account.id }).from(account).where(and(eq(account.userId, user.id), eq(account.providerId, "credential"))).limit(1),
  ]);
  const others = devices.filter((d) => d.id !== current?.session.id);

  return (
    <div className="mx-auto max-w-[1400px] px-5 py-12 md:px-10 md:py-16">
      <h1 className="text-[clamp(2rem,4vw,3rem)] font-semibold leading-tight tracking-[-0.04em]">
        Your <span className="font-serif font-normal italic">account.</span>
      </h1>
      <p className="mt-3 text-fg/60">
        Plan and payments are on the{" "}
        <Link href="/billing" className="text-accent-soft underline-offset-4 hover:underline">
          Billing
        </Link>{" "}
        page.
      </p>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        <Card title="Profile">
          <NameForm action={updateName} name={user.name} email={user.email} />
        </Card>

        <Card title="Password">
          {credential ? (
            <PasswordForm action={changePassword} />
          ) : (
            <p className="text-sm leading-relaxed text-fg/65">
              You sign in with Google, so there&apos;s no password to change here. To set one, log out and use &ldquo;Forgot password?&rdquo; on the login page.
            </p>
          )}
        </Card>
      </div>

      <section aria-labelledby="devices-h" className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="devices-h" className="text-lg font-medium">
              Logged-in devices <span className="text-muted">({devices.length})</span>
            </h2>
            <p className="mt-1 text-sm text-fg/60">
              {user.role === "admin"
                ? "Don't recognise one? Log it out and change your password."
                : `You can be logged in on up to ${MAX_DEVICES} devices. Logging in on another one logs out the one used longest ago.`}
            </p>
          </div>
          {others.length > 0 && (
            <ActionButton action={revokeOtherDevices} variant="danger" confirm={`Log out ${others.length} other device${others.length === 1 ? "" : "s"}?`}>
              Log out all other devices
            </ActionButton>
          )}
        </div>
        <ul className="mt-4 overflow-hidden rounded-2xl border border-line">
          {devices.map((d) => {
            const isCurrent = d.id === current?.session.id;
            return (
              <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-5 py-4 last:border-0">
                <span className="min-w-0 flex-1 basis-full sm:basis-0">
                  <span className="block font-medium">
                    {deviceName(d.userAgent)}
                    {isCurrent && <span className="ml-2 font-mono text-[10px] uppercase tracking-[0.15em] text-up">This device</span>}
                  </span>
                  <span className="block text-sm text-fg/60">
                    {shownIp(d.ipAddress) ? `${shownIp(d.ipAddress)} · ` : ""}Last active {timeFmt.format(d.updatedAt)} · Logged in {dateFmt.format(d.createdAt)}
                  </span>
                </span>
                {!isCurrent && (
                  <ActionButton action={revokeDevice.bind(null, d.id)} confirm={`Log out ${deviceName(d.userAgent)}?`}>
                    Log out
                  </ActionButton>
                )}
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-xs text-muted">A logged-out device may stay signed in for up to 5 minutes.</p>
      </section>
    </div>
  );
}
