ALTER TABLE "lesson" ADD COLUMN "next_video_id" text;--> statement-breakpoint
ALTER TABLE "lesson" ADD COLUMN "next_video_status" "video_status" DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE "lesson" ADD COLUMN "next_encode_progress" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "lesson" ADD CONSTRAINT "lesson_next_video_id_unique" UNIQUE("next_video_id");