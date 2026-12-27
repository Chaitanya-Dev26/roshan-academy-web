CREATE TABLE "problem" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"subject" text DEFAULT '' NOT NULL,
	"user_id" text,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"technical" text DEFAULT '' NOT NULL,
	"ref" text DEFAULT '' NOT NULL,
	"times" integer DEFAULT 1 NOT NULL,
	"first_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_at" timestamp with time zone DEFAULT now() NOT NULL,
	"solved_at" timestamp with time zone,
	"solved_by" text
);
--> statement-breakpoint
ALTER TABLE "problem" ADD CONSTRAINT "problem_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "problem" ADD CONSTRAINT "problem_solved_by_user_id_fk" FOREIGN KEY ("solved_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "problem_open_idx" ON "problem" USING btree ("kind","subject") WHERE "problem"."solved_at" is null;--> statement-breakpoint
CREATE INDEX "problem_last_idx" ON "problem" USING btree ("last_at");--> statement-breakpoint
CREATE INDEX "problem_user_idx" ON "problem" USING btree ("user_id");