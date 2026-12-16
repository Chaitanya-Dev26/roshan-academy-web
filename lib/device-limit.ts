/**
 * Password-sharing guard: a student can be logged in on at most MAX_DEVICES devices. Logging in on another one
 * ends the session that was used longest ago. Admins are exempt (Roshan may use a laptop, phone and tablet).
 * Pure and client-safe so it can be unit tested; lib/auth.ts applies it after each login.
 */
export const MAX_DEVICES = 2;

type SessionLike = { id: string; updatedAt: Date; expiresAt: Date };

/** Ids of the sessions to end so only the `max` most recently used, unexpired ones remain. Never the newest. */
export function sessionsOverLimit(sessions: SessionLike[], keepId: string, now = new Date(), max = MAX_DEVICES): string[] {
  const live = sessions.filter((s) => s.expiresAt > now && s.id !== keepId).sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  // The session just created always stays, so the others share max - 1 places
  return live.slice(Math.max(0, max - 1)).map((s) => s.id);
}
