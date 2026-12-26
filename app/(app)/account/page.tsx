import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { and, desc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { account, session } from "@/db/schema";
import { getSession, requireUser } from "@/lib/session";
import { MAX_DEVICES } from "@/lib/device-limit";
import { NameForm, PasswordForm } from "@/components/account/AccountForms";
import { Icon } from "@/components/kit/icons";
import { ActionButton } from "@/components/kit/Modal";
import { link } from "@/components/kit/styles";
import { Card, Page, PageSkeleton, Status } from "@/components/kit/ui";
import { changePassword, revokeDevice, revokeOtherDevices, updateName } from "./actions";

export const metadata: Metadata = { title: "Settings" };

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
    <Page
      title="Settings"
      subtitle={
        <>
          Your name, password and devices. Your plan and payments are in{" "}
          <Link href="/billing" className={link}>
            Billing
          </Link>
          .
        </>
      }
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
          <Card id="profile-h" title="Profile">
            <NameForm action={updateName} name={user.name} email={user.email} />
          </Card>
          <Card id="password-h" title="Password">
            {credential ? (
              <PasswordForm action={changePassword} />
            ) : (
              <p className="text-[14px] leading-relaxed text-muted">You log in with Google, so there&apos;s no password here. To set one, log out and choose &ldquo;Forgot password?&rdquo; on the login page.</p>
            )}
          </Card>
        </div>

        <Card
          id="devices-h"
          title={`Logged-in devices (${devices.length})`}
          description={
            user.role === "admin" ? "Don't recognise one? Log it out, then change your password." : `You can be logged in on up to ${MAX_DEVICES} devices. Logging in on another one logs out the one you used longest ago.`
          }
          actions={
            others.length > 0 && (
              <ActionButton
                action={revokeOtherDevices}
                confirm={{ title: "Log out your other devices?", body: `${others.length === 1 ? "The other device is" : `The ${others.length} other devices are`} logged out within 5 minutes. You stay logged in here.`, label: "Log them out" }}
              >
                Log out all others
              </ActionButton>
            )
          }
          flush
        >
          <ul className="divide-y divide-line">
            {devices.map((d) => {
              const isCurrent = d.id === current?.session.id;
              const ip = shownIp(d.ipAddress);
              return (
                <li key={d.id} className="flex items-center gap-4 px-5 py-3.5">
                  <Icon name={/iPhone|iPad|Android/.test(d.userAgent ?? "") ? "phone" : "computer"} className="size-5 text-fg/60" />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-3 text-[14px] font-medium">
                      {deviceName(d.userAgent)}
                      {isCurrent && <Status state="on">This device</Status>}
                    </span>
                    <span className="mt-0.5 block text-[13px] text-muted">
                      Last active {timeFmt.format(d.updatedAt)}
                      {ip ? ` · ${ip}` : ""}
                    </span>
                  </span>
                  {!isCurrent && (
                    <ActionButton action={revokeDevice.bind(null, d.id)} confirm={{ title: `Log out ${deviceName(d.userAgent)}?`, body: "It's logged out within 5 minutes.", label: "Log out" }}>
                      Log out
                    </ActionButton>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
    </Page>
  );
}
