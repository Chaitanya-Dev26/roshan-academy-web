import type { Metadata } from "next";
import { Suspense } from "react";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { announcement } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { timeAgo } from "@/lib/weeks";
import { AnnouncementForm } from "@/components/admin/AnnouncementForm";
import { Icon } from "@/components/kit/icons";
import { ActionButton } from "@/components/kit/Modal";
import { Card, Empty, Page, PageSkeleton, Tag } from "@/components/kit/ui";
import { deleteAnnouncement } from "./actions";

export const metadata: Metadata = { title: "Announcements" };

export default function AnnouncementsPage() {
  return (
    <Suspense fallback={<PageSkeleton aside />}>
      <Announcements />
    </Suspense>
  );
}

/** How many of the newest ones students see under the bell (components/app/Bell.tsx) */
const SHOWN = 6;

async function Announcements() {
  await requireAdmin();
  const items = await db.select().from(announcement).orderBy(desc(announcement.createdAt)).limit(50);
  const now = new Date();

  return (
    <Page title="Announcements" subtitle="Short updates for all your students. They see the newest ones under the bell at the top of every page.">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card id="posted-h" title="Posted" className="max-lg:order-2" flush>
          {items.length === 0 ? (
            <Empty icon="announce" title="Nothing posted yet">
              Tell students about new lessons, live sessions or holidays.
            </Empty>
          ) : (
            <ul className="divide-y divide-line">
              {items.map((a, i) => (
                <li key={a.id} className="flex items-start gap-4 py-4 pl-5 pr-3">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[15px] font-medium">
                      {a.title}
                      {i >= SHOWN && <Tag>No longer shown</Tag>}
                    </p>
                    {a.body && <p className="mt-1 max-w-prose whitespace-pre-line text-[14px] leading-relaxed text-fg/75">{a.body}</p>}
                    <p className="mt-1.5 text-[13px] text-muted">{timeAgo(a.createdAt, now)}</p>
                  </div>
                  <ActionButton action={deleteAnnouncement.bind(null, a.id)} variant="quiet" size="icon" label={`Delete ${a.title}`} confirm={{ title: `Delete “${a.title}”?`, body: "Students stop seeing it straight away.", label: "Delete", cancel: "Keep it" }}>
                    <Icon name="trash" />
                  </ActionButton>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card id="new-h" title="New announcement">
          <AnnouncementForm />
        </Card>
      </div>
    </Page>
  );
}
