import type { Metadata } from "next";
import { Suspense } from "react";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { announcement } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { dateFmt } from "@/lib/course-meta";
import { AdminPage, Card, EmptyRow, List, PageSkeleton, SectionTitle } from "@/components/admin/AdminUI";
import { ActionButton } from "@/components/admin/ContentForms";
import { AnnouncementForm } from "@/components/admin/AnnouncementForm";
import { deleteAnnouncement, postAnnouncement } from "./actions";

export const metadata: Metadata = { title: "Announcements" };

export default function AnnouncementsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Announcements />
    </Suspense>
  );
}

async function Announcements() {
  await requireAdmin();
  const items = await db.select().from(announcement).orderBy(desc(announcement.createdAt)).limit(50);

  return (
    <AdminPage title="Announcements" subtitle="Short updates for students. The newest three show on every student's dashboard.">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section aria-labelledby="posted-h">
          <SectionTitle id="posted-h" count={items.length}>
            Posted
          </SectionTitle>
          <List>
            {items.map((a, i) => (
              <li key={a.id} className="flex items-start gap-4 px-5 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-3 text-sm font-medium">
                    {a.title}
                    {i < 3 && <span className="text-xs font-normal text-up">On dashboards</span>}
                  </p>
                  {a.body && <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed text-fg/60">{a.body}</p>}
                  <p className="mt-1.5 text-xs text-muted">{dateFmt.format(a.createdAt)}</p>
                </div>
                <ActionButton action={deleteAnnouncement.bind(null, a.id)} variant="danger" confirm={`Delete "${a.title}"?`}>
                  Delete
                </ActionButton>
              </li>
            ))}
            {items.length === 0 && <EmptyRow>Nothing posted yet.</EmptyRow>}
          </List>
        </section>

        <Card title="New announcement">
          <AnnouncementForm action={postAnnouncement} />
        </Card>
      </div>
    </AdminPage>
  );
}
