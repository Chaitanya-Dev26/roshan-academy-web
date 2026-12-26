import { relations, sql } from "drizzle-orm";
import { boolean, customType, index, integer, pgEnum, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { tiers, videoStatuses } from "../../lib/course-meta";

// The value lists live in lib/course-meta.ts so client components can use them without pulling in Drizzle
export { tiers, videoStatuses, type Tier, type VideoStatus } from "../../lib/course-meta";

export const tierEnum = pgEnum("tier", tiers);
export const videoStatusEnum = pgEnum("video_status", videoStatuses);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
};

export const courseModule = pgTable(
  "module",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    /** The longer parts of the module's page, all optional: one point (or paragraph, for `about`) per line */
    outcomes: text("outcomes").notNull().default(""),
    about: text("about").notNull().default(""),
    requirements: text("requirements").notNull().default(""),
    audience: text("audience").notNull().default(""),
    position: integer("position").notNull(),
    minTier: tierEnum("min_tier").notNull().default("starter"),
    published: boolean("published").notNull().default(false),
    ...timestamps,
  },
  (t) => [index("module_position_idx").on(t.position)],
);

export const lesson = pgTable(
  "lesson",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    moduleId: uuid("module_id")
      .notNull()
      .references(() => courseModule.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    position: integer("position").notNull(),
    /** Bunny Stream video GUID. Null until an upload is started. */
    bunnyVideoId: text("bunny_video_id").unique(),
    videoStatus: videoStatusEnum("video_status").notNull().default("none"),
    /** Bunny's encoding progress, 0–100, while processing */
    encodeProgress: integer("encode_progress").notNull().default(0),
    durationSec: integer("duration_sec"),
    thumbnailUrl: text("thumbnail_url"),
    /** A new video on its way to replace this one. Students keep the current one until it's ready (lib/videos.ts). */
    nextVideoId: text("next_video_id").unique(),
    nextVideoStatus: videoStatusEnum("next_video_status").notNull().default("none"),
    nextEncodeProgress: integer("next_encode_progress").notNull().default(0),
    isFreePreview: boolean("is_free_preview").notNull().default(false),
    published: boolean("published").notNull().default(false),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("lesson_module_slug_uq").on(t.moduleId, t.slug),
    index("lesson_module_position_idx").on(t.moduleId, t.position),
  ],
);

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => "bytea" });

/**
 * A module's cover picture. Kept in the database because it's one small file per module (the browser shrinks it to
 * about 100 KB first), so no file storage service is needed. Its own table, so loading the course never reads it.
 */
export const moduleCover = pgTable("module_cover", {
  moduleId: uuid("module_id")
    .primaryKey()
    .references(() => courseModule.id, { onDelete: "cascade" }),
  contentType: text("content_type").notNull(),
  data: bytea("data").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

/**
 * A lesson's own picture, shown in lists and before its video starts. Without one, a frame from the video is used.
 * Two sizes, both made in the browser: `data` for the big spots, `small` for the lists.
 */
export const lessonCover = pgTable("lesson_cover", {
  lessonId: uuid("lesson_id")
    .primaryKey()
    .references(() => lesson.id, { onDelete: "cascade" }),
  contentType: text("content_type").notNull(),
  data: bytea("data").notNull(),
  small: bytea("small").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

/** Where each student stopped in each lesson. Written from the player in Phase 3. */
export const lessonProgress = pgTable(
  "lesson_progress",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lesson.id, { onDelete: "cascade" }),
    positionSec: integer("position_sec").notNull().default(0),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .default(sql`now()`)
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.lessonId] }), index("lesson_progress_lesson_idx").on(t.lessonId)],
);

export const courseModuleRelations = relations(courseModule, ({ many, one }) => ({
  lessons: many(lesson),
  cover: one(moduleCover, { fields: [courseModule.id], references: [moduleCover.moduleId] }),
}));

export const lessonRelations = relations(lesson, ({ one, many }) => ({
  module: one(courseModule, { fields: [lesson.moduleId], references: [courseModule.id] }),
  cover: one(lessonCover, { fields: [lesson.id], references: [lessonCover.lessonId] }),
  resources: many(lessonResource),
  progress: many(lessonProgress),
}));

export const lessonProgressRelations = relations(lessonProgress, ({ one }) => ({
  user: one(user, { fields: [lessonProgress.userId], references: [user.id] }),
  lesson: one(lesson, { fields: [lessonProgress.lessonId], references: [lesson.id] }),
}));

/** A student's private note on a lesson, optionally pinned to a moment in the video */
export const lessonNote = pgTable(
  "lesson_note",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lesson.id, { onDelete: "cascade" }),
    /** Seconds into the video when the note was written; null when there was no video playing */
    positionSec: integer("position_sec"),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("lesson_note_user_lesson_idx").on(t.userId, t.lessonId)],
);

/** Short updates from the coach, shown on every student's dashboard */
export const announcement = pgTable(
  "announcement",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    body: text("body").notNull().default(""),
    authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("announcement_created_idx").on(t.createdAt)],
);

/** A download for a lesson: a link to a file the coach hosts elsewhere (Google Drive, Dropbox…) */
export const lessonResource = pgTable(
  "lesson_resource",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lesson.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    url: text("url").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("lesson_resource_lesson_idx").on(t.lessonId)],
);

export const lessonResourceRelations = relations(lessonResource, ({ one }) => ({
  lesson: one(lesson, { fields: [lessonResource.lessonId], references: [lesson.id] }),
}));
