CREATE TABLE "shared_clips" (
	"id" varchar(16) PRIMARY KEY NOT NULL,
	"user_id" text,
	"chapter_id" varchar(128) NOT NULL,
	"version_id" varchar(64) DEFAULT 'default' NOT NULL,
	"start_seconds" integer NOT NULL,
	"end_seconds" integer NOT NULL,
	"note" varchar(500),
	"views_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "shared_clips_range_check" CHECK ("shared_clips"."start_seconds" >= 0 AND "shared_clips"."end_seconds" > "shared_clips"."start_seconds")
);
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "show_in_donors_list" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "show_donation_amount" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "shared_clips" ADD CONSTRAINT "shared_clips_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shared_clips" ADD CONSTRAINT "shared_clips_chapter_id_chapters_id_fk" FOREIGN KEY ("chapter_id") REFERENCES "public"."chapters"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "shared_clips_user_idx" ON "shared_clips" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "shared_clips_chapter_idx" ON "shared_clips" USING btree ("chapter_id");--> statement-breakpoint
CREATE INDEX "shared_clips_created_at_idx" ON "shared_clips" USING btree ("created_at");