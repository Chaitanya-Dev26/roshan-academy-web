import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { desc, ilike, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import { subscription, user } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { resolveAccess } from "@/lib/access-rules";
import { AdminPage, PageSkeleton } from "@/components/admin/AdminUI";
import { AccessBadge } from "@/components/admin/AccessBadge";
import { dateFmt } from "@/components/learn/LearnUI";

export const metadata: Metadata = { title: "Students" };

const LIMIT = 50;

export default function StudentsPage({ searchParams }: PageProps<"/admin/students">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Students searchParams={searchParams} />
    </Suspense>
  );
}

async function Students({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const raw = (await searchParams).q;
  const q = (Array.isArray(raw) ? raw[0] : raw)?.trim().slice(0, 100) ?? "";
  // Escape LIKE wildcards so "%" or "_" in a search are matched literally
  const pattern = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

  const users = await db
    .select({ id: user.id, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt })
    .from(user)
    .where(q ? or(ilike(user.email, pattern), ilike(user.name, pattern)) : undefined)
    .orderBy(desc(user.createdAt))
    .limit(LIMIT);

  const subs = users.length ? await db.select().from(subscription).where(inArray(subscription.userId, users.map((u) => u.id))) : [];
  const now = new Date();

  return (
    <AdminPage title={{ pre: "Your", accent: "students." }} subtitle="Everyone with an account. Open a student to give or remove access.">
      <form role="search" className="flex max-w-xl gap-2">
        <label htmlFor="q" className="sr-only">
          Search by name or email
        </label>
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={q}
          placeholder="Search by name or email"
          className="block w-full rounded-full border border-line bg-bg/70 px-5 py-2.5 text-[15px] outline-none transition-colors placeholder:text-muted/70 focus:border-accent-soft focus:ring-2 focus:ring-accent/25"
        />
        <button type="submit" className="shrink-0 rounded-full border border-line px-5 py-2.5 text-sm font-medium text-fg/80 transition-colors hover:bg-white/[0.05] hover:text-fg">
          Search
        </button>
      </form>

      <ul className="mt-8 overflow-hidden rounded-2xl border border-line">
        {users.map((u) => {
          const access = resolveAccess(
            subs.filter((s) => s.userId === u.id),
            now,
          );
          return (
            <li key={u.id} className="border-b border-line last:border-0">
              <Link href={`/admin/students/${u.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 transition-colors hover:bg-white/[0.03]">
                <span className="min-w-0 flex-1 basis-full sm:basis-0">
                  <span className="block truncate font-medium">
                    {u.name}
                    {u.role === "admin" && <span className="ml-2 font-mono text-[10px] uppercase tracking-[0.15em] text-accent-soft">Admin</span>}
                  </span>
                  <span className="block truncate text-sm text-fg/60">{u.email}</span>
                </span>
                <AccessBadge access={access} />
                <span className="w-28 text-right text-xs text-muted">Joined {dateFmt.format(u.createdAt)}</span>
              </Link>
            </li>
          );
        })}
        {users.length === 0 && <li className="px-5 py-10 text-center text-sm text-muted">{q ? `No one matches “${q}”.` : "No accounts yet."}</li>}
      </ul>
      {users.length === LIMIT && <p className="mt-3 text-xs text-muted">Showing the newest {LIMIT}. Search to find someone else.</p>}
    </AdminPage>
  );
}
