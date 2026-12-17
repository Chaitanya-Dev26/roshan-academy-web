import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { desc, ilike, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import { subscription, user } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { resolveAccess } from "@/lib/access-rules";
import { AdminPage, EmptyRow, PageSkeleton } from "@/components/admin/AdminUI";
import { buttonClass, inputClass } from "@/components/ui/styles";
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
    <AdminPage title="Students" subtitle="Everyone with an account. Open a student to give or remove access.">
      <form role="search" className="flex max-w-lg gap-2">
        <label htmlFor="q" className="sr-only">
          Search by name or email
        </label>
        <div className="relative flex-1">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden>
            <circle cx="7" cy="7" r="4.5" />
            <path d="m10.5 10.5 3 3" strokeLinecap="round" />
          </svg>
          <input id="q" name="q" type="search" defaultValue={q} placeholder="Search by name or email" className={`${inputClass} h-9 pl-9`} />
        </div>
        <button type="submit" className={buttonClass("ghost")}>
          Search
        </button>
      </form>

      <div className="mt-5 overflow-hidden rounded-lg border border-line bg-surface">
        <div className="hidden grid-cols-[minmax(0,1fr)_10rem_8rem] gap-4 border-b border-line px-5 py-2.5 text-xs text-muted sm:grid" aria-hidden>
          <span>Student</span>
          <span>Access</span>
          <span className="text-right">Joined</span>
        </div>
        <ul className="divide-y divide-line">
          {users.map((u) => {
            const access = resolveAccess(
              subs.filter((s) => s.userId === u.id),
              now,
            );
            return (
              <li key={u.id}>
                <Link href={`/admin/students/${u.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 px-5 py-3 transition-colors hover:bg-surface-2/60 sm:grid-cols-[minmax(0,1fr)_10rem_8rem]">
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 truncate text-sm font-medium">
                      {u.name}
                      {u.role === "admin" && <span className="rounded border border-line-strong px-1.5 py-px text-[11px] font-normal text-fg/70">Admin</span>}
                    </span>
                    <span className="block truncate text-[13px] text-fg/55">{u.email}</span>
                  </span>
                  <span>
                    <AccessBadge access={access} />
                  </span>
                  <span className="col-span-2 text-xs text-muted sm:col-span-1 sm:text-right">
                    <span className="sm:hidden">Joined </span>
                    {dateFmt.format(u.createdAt)}
                  </span>
                </Link>
              </li>
            );
          })}
          {users.length === 0 && <EmptyRow>{q ? `No one matches “${q}”.` : "No accounts yet."}</EmptyRow>}
        </ul>
      </div>
      {users.length === LIMIT && <p className="mt-3 text-xs text-muted">Showing the newest {LIMIT}. Search to find someone else.</p>}
    </AdminPage>
  );
}
