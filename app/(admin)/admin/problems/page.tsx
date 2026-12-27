import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/session";
import { problemFilters, problemsPage, type ProblemFilter } from "@/lib/admin";
import { ProblemList } from "@/components/admin/ProblemList";
import { Card, Empty, FilterTabs, Page, Pager, PageSkeleton } from "@/components/kit/ui";

export const metadata: Metadata = { title: "Problems" };

export default function ProblemsPage({ searchParams }: PageProps<"/admin/problems">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Problems searchParams={searchParams} />
    </Suspense>
  );
}

const labels: Record<ProblemFilter, string> = { open: "Needs you", info: "Good to know", solved: "Solved" };
const nothing: Record<ProblemFilter, { title: string; text: string }> = {
  open: { title: "All clear", text: "If something goes wrong that needs you, it shows up here and you get an email." },
  info: { title: "Nothing to report", text: "Small things show up here without an email, for example a card that was declined." },
  solved: { title: "Nothing here yet", text: "Problems move here when they're over." },
};

async function Problems({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const params = await searchParams;
  const show = problemFilters.find((f) => f === params.show) ?? "open";
  const { list, counts, page, pages } = await problemsPage({ show, page: Number.parseInt(String(params.page), 10) || 1 });
  const href = (f: ProblemFilter, n = 1) => {
    const p = new URLSearchParams();
    if (f !== "open") p.set("show", f);
    if (n > 1) p.set("page", String(n));
    return `/admin/problems${p.size ? `?${p}` : ""}`;
  };
  return (
    <Page title="Problems" subtitle="What went wrong on your site, who it happened to, and what to do.">
      <Card id="problems-h" title={labels[show]} actions={<FilterTabs label="Show" items={problemFilters.map((f) => ({ href: href(f), label: labels[f], count: counts[f], active: f === show }))} />} flush>
        {list.length === 0 ? (
          <Empty icon="check" title={nothing[show].title}>
            {nothing[show].text}
          </Empty>
        ) : (
          <>
            <ProblemList list={list} now={new Date()} />
            <Pager page={page} pages={pages} href={(n) => href(show, n)} />
          </>
        )}
      </Card>
    </Page>
  );
}
