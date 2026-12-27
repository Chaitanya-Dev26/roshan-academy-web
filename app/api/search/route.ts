import { asc, desc, ilike, ne, or } from "drizzle-orm";
import { db } from "@/db";
import { courseModule, lesson, user } from "@/db/schema";
import { getSession } from "@/lib/session";
import { getCourse } from "@/lib/course";
import { numbers } from "@/lib/lesson-state";

/** Results for the ⌘K palette: pages, lessons (called sub modules in the admin), and for admins students and modules. */

export type SearchItem = { group: "Pages" | "Lessons" | "Sub modules" | "Students" | "Modules"; label: string; detail?: string; href: string };

const studentPages: SearchItem[] = [
  { group: "Pages", label: "Dashboard", href: "/dashboard" },
  { group: "Pages", label: "Course", href: "/learn" },
  { group: "Pages", label: "My progress", href: "/progress" },
  { group: "Pages", label: "Billing", href: "/billing" },
  { group: "Pages", label: "Settings", href: "/account" },
];
const adminPages: SearchItem[] = [
  { group: "Pages", label: "Admin overview", href: "/admin" },
  { group: "Pages", label: "Modules", detail: "Admin", href: "/admin/content" },
  { group: "Pages", label: "Subscriptions", detail: "Admin", href: "/admin/subscriptions" },
  { group: "Pages", label: "Payments", detail: "Admin", href: "/admin/subscriptions/payments" },
  { group: "Pages", label: "Students", detail: "Admin", href: "/admin/students" },
  { group: "Pages", label: "Announcements", detail: "Admin", href: "/admin/announcements" },
  { group: "Pages", label: "Problems", detail: "Admin", href: "/admin/problems" },
];

const LIMIT = 8;

/** With its module's title, which is searched too */
type LessonItem = { item: SearchItem; module: string };

/** The lessons a student has, numbered as on their pages */
async function courseLessons(userId: string, isAdmin: boolean): Promise<LessonItem[]> {
  const { modules } = await getCourse(userId, isAdmin);
  return modules.flatMap((m, mi) =>
    m.lessons.map((l, li) => ({ module: m.title, item: { group: "Lessons", label: l.title, detail: `${mi + 1}.${li + 1} · ${m.title}${l.access === "locked" ? " · Locked" : ""}`, href: l.href } })),
  );
}

/** Everything an admin can edit, hidden or not. Only live ones have the number that students know. */
async function subModules(): Promise<LessonItem[]> {
  const modules = await db.query.courseModule.findMany({
    columns: { id: true, title: true, published: true },
    orderBy: [asc(courseModule.position), asc(courseModule.createdAt)],
    with: { lessons: { columns: { id: true, title: true, published: true }, where: ne(lesson.title, ""), orderBy: [asc(lesson.position), asc(lesson.createdAt)] } },
  });
  const moduleNumbers = numbers(modules);
  return modules.flatMap((m, mi) => {
    const own = numbers(m.lessons);
    const title = m.title || "Untitled module";
    return m.lessons.map((l, li) => ({
      module: title,
      item: {
        group: "Sub modules",
        label: l.title,
        detail: moduleNumbers[mi] && own[li] ? `${moduleNumbers[mi]}.${own[li]} · ${title}` : `Hidden · ${title}`,
        href: `/admin/content/${m.id}/${l.id}`,
      },
    }));
  });
}

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return Response.json({ error: "Not signed in" }, { status: 401 });
  const isAdmin = session.user.role === "admin";

  const params = new URL(request.url).searchParams;
  // Searching from the admin pages opens a lesson's editor, elsewhere the lesson itself
  const editing = isAdmin && params.get("area") === "admin";
  const q = (params.get("q") ?? "").trim().slice(0, 100);
  const needle = q.toLowerCase();
  const has = (...texts: (string | undefined)[]) => !needle || texts.some((t) => t?.toLowerCase().includes(needle));

  // The pages of the area you're in first
  const pages = (editing ? [...adminPages, ...studentPages.map((p) => ({ ...p, detail: "Student view" }))] : [...studentPages, ...(isAdmin ? adminPages : [])]).filter((p) => has(p.label));

  const lessons = (editing ? await subModules() : await courseLessons(session.user.id, isAdmin))
    .filter((l) => has(l.item.label, l.module))
    .slice(0, LIMIT)
    .map((l) => l.item);

  const items = [...pages, ...lessons];

  if (isAdmin && q) {
    // Escape LIKE wildcards so "%" or "_" are matched literally
    const pattern = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    const [students, mods] = await Promise.all([
      db
        .select({ id: user.id, name: user.name, email: user.email })
        .from(user)
        .where(or(ilike(user.name, pattern), ilike(user.email, pattern)))
        .orderBy(desc(user.createdAt))
        .limit(6),
      db.select({ id: courseModule.id, title: courseModule.title, published: courseModule.published }).from(courseModule).where(ilike(courseModule.title, pattern)).orderBy(asc(courseModule.position)).limit(4),
    ]);
    items.push(
      ...students.map((s) => ({ group: "Students" as const, label: s.name, detail: s.email, href: `/admin/students/${s.id}` })),
      ...mods.map((m) => ({ group: "Modules" as const, label: m.title, detail: m.published ? "Edit module" : "Edit module · Hidden", href: `/admin/content/${m.id}` })),
    );
  }

  return Response.json({ items }, { headers: { "Cache-Control": "private, no-store" } });
}
