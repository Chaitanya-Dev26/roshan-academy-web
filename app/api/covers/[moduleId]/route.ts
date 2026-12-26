import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { moduleCover } from "@/db/schema";
import { getSession } from "@/lib/session";

/**
 * A module's cover picture, for signed-in viewers. The address carries ?v=<time saved>, so browsers can keep a
 * picture for a year and still show a new one straight away.
 */
export async function GET(_request: Request, { params }: RouteContext<"/api/covers/[moduleId]">) {
  if (!(await getSession())) return new Response("Not signed in", { status: 401 });
  const { moduleId } = await params;
  if (!z.uuid().safeParse(moduleId).success) return new Response("Not found", { status: 404 });
  const [cover] = await db.select().from(moduleCover).where(eq(moduleCover.moduleId, moduleId)).limit(1);
  if (!cover) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(cover.data), {
    headers: { "Content-Type": cover.contentType, "Cache-Control": "private, max-age=31536000, immutable" },
  });
}
