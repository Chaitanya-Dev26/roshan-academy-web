"use server";

import { headers } from "next/headers";
import { refresh } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { APIError } from "better-auth/api";
import { db } from "@/db";
import { session } from "@/db/schema";
import { auth } from "@/lib/auth";
import { getSession, requireUser } from "@/lib/session";
import { allow } from "@/lib/rate-limit";
import type { FormState } from "@/app/(admin)/admin/content/actions";

/** Better Auth's error message, or a fallback. Wrong current password gets a clearer wording. */
function authError(e: unknown, fallback: string) {
  if (e instanceof APIError) {
    const body = e.body as { code?: string; message?: string } | undefined;
    if (body?.code === "INVALID_PASSWORD") return "Your current password isn't right.";
    return body?.message || fallback;
  }
  throw e;
}

const nameSchema = z.object({ name: z.string().trim().min(2, "Name is too short").max(80, "Name is too long") });

export async function updateName(_: FormState, formData: FormData): Promise<FormState> {
  await requireUser();
  const parsed = nameSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  try {
    await auth.api.updateUser({ body: { name: parsed.data.name }, headers: await headers() });
  } catch (e) {
    return { error: authError(e, "Couldn't save your name. Please try again.") };
  }
  refresh();
  return { saved: true };
}

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: z.string().min(8, "New password must be at least 8 characters").max(128, "New password is too long"),
    confirm: z.string(),
  })
  .refine((v) => v.newPassword === v.confirm, { message: "The new passwords don't match" })
  .refine((v) => v.newPassword !== v.currentPassword, { message: "Choose a password you haven't used here" });

/** Changing the password also logs out every other device, in case someone else knew the old one */
export async function changePassword(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = passwordSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  // Stops someone with a stolen session from guessing the current password
  if (!(await allow(`change-password:${user.id}`, { max: 5, windowSec: 15 * 60 }))) {
    return { error: "Too many attempts. Please wait 15 minutes and try again." };
  }
  try {
    await auth.api.changePassword({
      body: { currentPassword: parsed.data.currentPassword, newPassword: parsed.data.newPassword, revokeOtherSessions: true },
      headers: await headers(),
    });
  } catch (e) {
    return { error: authError(e, "Couldn't change your password. Please try again.") };
  }
  refresh();
  return { saved: true };
}

/**
 * Log out one device. Takes the session id (not its token, which must never reach the browser) and looks up the
 * token server-side, only among this user's own sessions.
 */
export async function revokeDevice(sessionId: string) {
  const user = await requireUser();
  const current = await getSession();
  if (current?.session.id === sessionId) return; // the "Log out" menu item handles this device
  const [row] = await db
    .select({ token: session.token })
    .from(session)
    .where(and(eq(session.id, sessionId), eq(session.userId, user.id)))
    .limit(1);
  if (!row) return;
  await auth.api.revokeSession({ body: { token: row.token }, headers: await headers() });
  refresh();
}

export async function revokeOtherDevices() {
  await requireUser();
  await auth.api.revokeOtherSessions({ headers: await headers() });
  refresh();
}
