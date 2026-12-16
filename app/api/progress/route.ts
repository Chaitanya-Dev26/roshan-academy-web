import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { lessonProgress } from "@/db/schema";
import { auth } from "@/lib/auth";
import { env } from "@/lib/env";
import { watchableLesson } from "@/lib/course";

/**
 * The lesson player saves where the student is every ~15 seconds, on pause, and when they leave the page
 * (fetch with keepalive). A route handler rather than a server action so it works from `pagehide`.
 */

const body = z.object({
  lessonId: z.uuid(),
  positionSec: z.number().min(0).max(72 * 60 * 60),
  completed: z.boolean().optional(),
});

export async function POST(request: Request) {
  // Only our own pages may call this (the session cookie alone isn't enough against cross-site posts)
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(env.BETTER_AUTH_URL).origin) {
    return Response.json({ error: "Bad origin" }, { status: 403 });
  }

  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ error: "Not signed in" }, { status: 401 });

  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Bad request" }, { status: 400 });
  const { lessonId, completed } = parsed.data;

  const target = await watchableLesson(session.user.id, session.user.role === "admin", lessonId);
  if (!target) return Response.json({ error: "No access to this lesson" }, { status: 403 });

  const max = target.durationSec ?? Number.MAX_SAFE_INTEGER;
  const positionSec = Math.min(Math.floor(parsed.data.positionSec), max);

  await db
    .insert(lessonProgress)
    .values({ userId: session.user.id, lessonId, positionSec, completedAt: completed ? new Date() : null })
    .onConflictDoUpdate({
      target: [lessonProgress.userId, lessonProgress.lessonId],
      set: {
        positionSec,
        updatedAt: new Date(),
        // Finishing marks it complete; plain position saves never un-complete it
        ...(completed ? { completedAt: sql`coalesce(${lessonProgress.completedAt}, now())` } : {}),
      },
    });

  return new Response(null, { status: 204 });
}
