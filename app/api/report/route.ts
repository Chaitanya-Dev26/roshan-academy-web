import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { lesson } from "@/db/schema";
import { auth } from "@/lib/auth";
import { playerAnswer } from "@/lib/bunny";
import { watchableLesson } from "@/lib/course";
import { bunnyEnabled, env } from "@/lib/env";
import { pageAt } from "@/lib/places";
import { inShort, sentLately } from "@/lib/problem-mail";
import { solved, tell, tellError } from "@/lib/problems";

/**
 * Problems that only the browser sees (lib/report.ts). Anyone can send something here, so nothing is taken over as it is:
 * a page has to be one of ours, a video one that this student may watch, and the same report counts once in ten minutes.
 * What visitors who aren't logged in write is left out.
 */

const text = z.string().max(400);
const body = z.discriminatedUnion("what", [
  z.object({ what: z.literal("page"), path: text, message: text }),
  z.object({ what: z.literal("script"), path: text, message: text }),
  z.object({ what: z.literal("video"), lessonId: z.uuid() }),
  z.object({ what: z.literal("upload"), lessonId: z.uuid(), message: text }),
]);
const done = () => new Response(null, { status: 204 });

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(env.BETTER_AUTH_URL).origin) return Response.json({ error: "Bad origin" }, { status: 403 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Bad request" }, { status: 400 });
  const r = parsed.data;
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    const [userId, admin] = [session?.user.id, session?.user.role === "admin"];

    if (r.what === "page" || r.what === "script") {
      const page = pageAt(r.path);
      const kind = r.what === "page" ? "page-crashed" : "browser-error";
      if (!page || sentLately(`${kind}:${page.name}:${userId}`)) return done();
      const by = admin ? ("admin" as const) : userId ? undefined : ("visitor" as const);
      tell(kind, { userId, subject: page.name, details: { page: page.name, by }, technical: `In the browser: ${userId ? inShort(r.message) : "see Sentry"}` });
      return done();
    }

    if (!userId) return Response.json({ error: "Not signed in" }, { status: 401 });
    if (sentLately(`${r.what}:${r.lessonId}:${userId}`)) return done();
    const [row] = await db.select({ title: lesson.title, videoId: lesson.bunnyVideoId }).from(lesson).where(eq(lesson.id, r.lessonId)).limit(1);
    if (!row) return done();
    const details = { what: row.title };

    if (r.what === "upload") {
      if (admin) tell("upload-stopped", { subject: r.lessonId, details, technical: `Upload to Bunny: ${inShort(r.message)}` });
      return done();
    }

    if (!row.videoId || !bunnyEnabled || !(await watchableLesson(userId, admin, r.lessonId))) return done();
    // Is it only this student, or does Bunny refuse everyone?
    const status = await playerAnswer(row.videoId);
    const technical = `Bunny's player answered ${status || "nothing"} for video ${row.videoId}`;
    if (status === 404) tell("video-missing", { subject: r.lessonId, details, technical });
    else if (status === 403) tell("videos-down", { technical });
    else {
      if (status === 200) solved({ kinds: ["video-missing"], subject: r.lessonId });
      tell("video-not-starting", { userId, details, technical });
    }
  } catch (e) {
    tellError(e, "POST /api/report");
  }
  return done();
}
