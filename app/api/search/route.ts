import { asc, desc, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { courseModule, user } from "@/db/schema";
import { getSession } from "@/lib/session";
import { getCourse } from "@/lib/course";

/** Results for the ⌘K palette: pages, lessons, and (for admins) students and modules. */

export type SearchItem = { group: "Pages" | "Lessons" | "Students" | "Modules"; label: string; detail?: string; href: string };

const studentPages: SearchItem[] = [
  { group: "Pages", label: "Dashboard", href: "/dashboard" },
  { group: "Pages", label: "Course", href: "/learn" },
  { group: "Pages", label: "My progress", href: "/progress" },
  { group: "Pages", label: "Billing", href: "/billing" },
  { group: "Pages", label: "Settings", href: "/account" },
];
const adminPages: SearchItem[] = [
  { group: "Pages", label: "Admin overview", href: "/admin" },
  { group: "Pages", label: "Content", detail: "Admin", href: "/admin/content" },
  { group: "Pages", label: "Subscriptions", detail: "Admin", href: "/admin/subscriptions" },
  { group: "Pages", label: "Payments", detail: "Admin", href: "/admin/subscriptions/payments" },
  { group: "Pages", label: "Students", detail: "Admin", href: "/admin/students" },
  { group: "Pages", label: "Announcements", detail: "Admin", href: "/admin/announcements" },
];

const LIMIT = 8;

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

  const pages = [...studentPages, ...(isAdmin ? adminPages : [])].filter((p) => has(p.label));

  const { modules } = await getCourse(session.user.id, isAdmin);
  const lessons: SearchItem[] = modules
    .flatMap((m, mi) =>
      m.lessons
        .map((l, li) => ({ l, number: `${mi + 1}.${li + 1}` }))
        .filter(({ l }) => has(l.title, m.title))
        .map(({ l, number }) => ({
          group: "Lessons" as const,
          label: l.title,
          detail: `${number} · ${m.title}${l.access === "locked" ? " · Locked" : ""}`,
          href: editing ? `/admin/content/${m.id}/${l.id}` : l.href,
        })),
    )
    .slice(0, LIMIT);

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
      db.select({ id: courseModule.id, title: courseModule.title }).from(courseModule).where(ilike(courseModule.title, pattern)).orderBy(asc(courseModule.position)).limit(4),
    ]);
    items.push(
      ...students.map((s) => ({ group: "Students" as const, label: s.name, detail: s.email, href: `/admin/students/${s.id}` })),
      ...mods.map((m) => ({ group: "Modules" as const, label: m.title, detail: "Edit module", href: `/admin/content/${m.id}` })),
    );
  }

  return Response.json({ items }, { headers: { "Cache-Control": "private, no-store" } });
}
