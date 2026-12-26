import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { courseModule, lesson } from "@/db/schema";
import { requireAdmin } from "@/lib/session";

/**
 * "Preview" in the module editor: /admin/preview?module=<id>&lesson=<id> opens the student's page.
 * It goes by id because a hidden module's address changes with its title, possibly a moment before the click.
 */
export async function GET(request: Request) {
  await requireAdmin();
  const params = new URL(request.url).searchParams;
  const id = z.uuid().safeParse(params.get("module"));
  const [m] = id.success ? await db.select({ slug: courseModule.slug }).from(courseModule).where(eq(courseModule.id, id.data)).limit(1) : [];
  if (!m) return new Response("Module not found", { status: 404 });
  const lessonId = z.uuid().safeParse(params.get("lesson"));
  const [l] = lessonId.success ? await db.select({ slug: lesson.slug, title: lesson.title }).from(lesson).where(eq(lesson.id, lessonId.data)).limit(1) : [];
  redirect(l?.title ? `/learn/${m.slug}/${l.slug}` : `/learn/${m.slug}`);
}
