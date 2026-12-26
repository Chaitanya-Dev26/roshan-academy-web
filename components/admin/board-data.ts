import type { ContentTree } from "@/lib/admin";
import type { BoardModule } from "./ContentBoard";

/** Only the fields the board needs go to the browser */
export const boardModule = (m: ContentTree[number]): BoardModule => ({
  id: m.id,
  title: m.title,
  minTier: m.minTier,
  published: m.published,
  lessons: m.lessons.map((l) => ({ id: l.id, title: l.title, durationSec: l.durationSec, status: l.videoStatus, published: l.published, isFreePreview: l.isFreePreview, thumbnailUrl: l.thumbnailUrl })),
});
