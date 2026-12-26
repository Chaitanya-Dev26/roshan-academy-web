import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { lessonCover } from "@/db/schema";
import { getSession } from "@/lib/session";

/** A lesson's own picture, for signed-in viewers. `?small=1` is the size for lists; `?v=` works as in ../../[moduleId]. */
export async function GET(request: Request, { params }: RouteContext<"/api/covers/lesson/[lessonId]">) {
  if (!(await getSession())) return new Response("Not signed in", { status: 401 });
  const { lessonId } = await params;
  if (!z.uuid().safeParse(lessonId).success) return new Response("Not found", { status: 404 });
  const small = new URL(request.url).searchParams.has("small");
  const [cover] = await db
    .select({ contentType: lessonCover.contentType, data: small ? lessonCover.small : lessonCover.data })
    .from(lessonCover)
    .where(eq(lessonCover.lessonId, lessonId))
    .limit(1);
  if (!cover) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(cover.data), {
    headers: { "Content-Type": cover.contentType, "Cache-Control": "private, max-age=31536000, immutable" },
  });
}
