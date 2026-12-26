import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/session";
import { studentList } from "@/lib/admin";
import { studentFilters, type StudentFilter } from "@/lib/subscribers";
import { dateFmt } from "@/lib/course-meta";
import { timeAgo } from "@/lib/weeks";
import { AccessStatus } from "@/components/admin/AccessStatus";
import { Icon } from "@/components/kit/icons";
import { button, field } from "@/components/kit/styles";
import { Card, Empty, FilterTabs, Meter, Page, Pager, PageSkeleton, Person } from "@/components/kit/ui";

export const metadata: Metadata = { title: "Students" };

export default function StudentsPage({ searchParams }: PageProps<"/admin/students">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Students searchParams={searchParams} />
    </Suspense>
  );
}

const labels: Record<StudentFilter, string> = { all: "All", paying: "Paying", given: "Free access", none: "No plan", ending: "Ending soon" };
const nothing: Record<StudentFilter, { title: string; text: string }> = {
  all: { title: "No students yet", text: "Everyone who creates an account shows up here." },
  paying: { title: "Nobody is paying yet", text: "Students who buy a plan show up here." },
  given: { title: "No free access given", text: "Open a student and choose “Give access” to let them in without paying." },
  none: { title: "Everyone has a plan", text: "Accounts without a plan show up here." },
  ending: { title: "Nothing ends this week", text: "Students whose access stops within 7 days show up here." },
};

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

async function Students({ searchParams }: { searchParams: Promise<Params> }) {
  await requireAdmin();
  const params = await searchParams;
  const q = one(params.q).trim().slice(0, 100);
  const filter = studentFilters.find((f) => f === one(params.show)) ?? "all";
  const now = new Date();
  const { rows, counts, page, pages, lessonsLive } = await studentList({ q, filter, page: Number.parseInt(one(params.page), 10) || 1, now });

  const href = (p: { show?: StudentFilter; page?: number }) => {
    const s = new URLSearchParams();
    if (q) s.set("q", q);
    const show = p.show ?? filter;
    if (show !== "all") s.set("show", show);
    if (p.page && p.page > 1) s.set("page", String(p.page));
    return `/admin/students${s.size ? `?${s}` : ""}`;
  };
  const cols = "lg:grid-cols-[minmax(0,1fr)_150px_140px_100px] xl:grid-cols-[minmax(0,1fr)_170px_150px_120px_110px]";

  return (
    <Page title="Students" subtitle="Everyone with an account. Open someone to see how they're doing, or to give them access.">
      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <FilterTabs label="Show" items={studentFilters.map((f) => ({ href: href({ show: f }), label: labels[f], count: counts[f], active: f === filter }))} />
        <form role="search" className="flex gap-2 md:max-w-sm xl:w-80">
          {filter !== "all" && <input type="hidden" name="show" value={filter} />}
          <label className="relative flex-1">
            <span className="sr-only">Search by name or email</span>
            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input key={q} name="q" type="search" defaultValue={q} placeholder="Search by name or email" className={`${field} h-10 pl-9`} />
          </label>
          <button type="submit" className={button("secondary")}>
            Search
          </button>
        </form>
      </div>

      <Card flush>
        {rows.length === 0 ? (
          q ? (
            <Empty icon="search" title={`No one matches “${q}”`} action={<Link href="/admin/students" className={button("secondary", "sm")}>Show everyone</Link>}>
              {filter === "all" ? "Check the spelling, or try part of their email." : `Under “${labels[filter]}”. They may be in another list.`}
            </Empty>
          ) : (
            <Empty icon="students" title={nothing[filter].title}>
              {nothing[filter].text}
            </Empty>
          )
        ) : (
          <>
            <div className={`hidden gap-4 border-b border-line px-5 py-2.5 text-[13px] text-muted lg:grid ${cols}`} aria-hidden>
              <span>Student</span>
              <span>Plan</span>
              <span>Lessons finished</span>
              <span>Last watched</span>
              <span className="hidden text-right xl:block">Joined</span>
            </div>
            <ul className="divide-y divide-line">
              {rows.map((u) => (
                <li key={u.id}>
                  <Link href={`/admin/students/${u.id}`} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-3 transition-colors hover:bg-surface-2/60 ${cols}`}>
                    <span className="flex min-w-0 items-center gap-3">
                      <Person name={u.name} image={u.image} />
                      <span className="min-w-0">
                        <span className="block truncate text-[14px] font-medium">{u.name}</span>
                        <span className="block truncate text-[13px] text-muted">{u.email}</span>
                      </span>
                    </span>
                    <AccessStatus access={u.access} now={now} />
                    <span className="col-span-2 flex items-center gap-3 text-[13px] max-lg:pl-12 lg:col-span-1">
                      <Meter value={lessonsLive ? u.done / lessonsLive : 0} className="h-1.5 w-20" />
                      <span className="text-muted">
                        {u.done}/{lessonsLive}
                        <span className="lg:hidden"> lessons finished</span>
                      </span>
                    </span>
                    <span className="hidden text-[13px] text-muted lg:block">{u.lastWatched ? timeAgo(u.lastWatched, now) : "Not yet"}</span>
                    <span className="hidden text-right text-[13px] text-muted xl:block">{dateFmt.format(u.createdAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Pager page={page} pages={pages} href={(p) => href({ page: p })} />
          </>
        )}
      </Card>
    </Page>
  );
}
