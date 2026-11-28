CREATE TABLE "listening_history" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"chapter_id" varchar(128) NOT NULL,
	"version_id" varchar(64) DEFAULT 'default' NOT NULL,
	"started_at" timestamp NOT NULL,
	"ended_at" timestamp NOT NULL,
	"start_position_seconds" integer DEFAULT 0 NOT NULL,
	"end_position_seconds" integer DEFAULT 0 NOT NULL,
	"listened_seconds" integer DEFAULT 0 NOT NULL,
	"is_completed" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE "chapter_audio_versions" ADD COLUMN "audio_size_bytes" bigint;--> statement-breakpoint
ALTER TABLE "chapters" ADD COLUMN "audio_size_bytes" bigint;--> statement-breakpoint
ALTER TABLE "volumes" ADD COLUMN "display_label" varchar(120);--> statement-breakpoint
ALTER TABLE "listening_history" ADD CONSTRAINT "listening_history_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "listening_history" ADD CONSTRAINT "listening_history_chapter_id_chapters_id_fk" FOREIGN KEY ("chapter_id") REFERENCES "public"."chapters"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "listening_history_user_ended_idx" ON "listening_history" USING btree ("user_id","ended_at");--> statement-breakpoint
CREATE INDEX "listening_history_chapter_idx" ON "listening_history" USING btree ("chapter_id");