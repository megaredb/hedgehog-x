CREATE TABLE "broadcast_items" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"broadcast_id" varchar(36) NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"chapter_id" varchar(128) NOT NULL,
	"version_id" varchar(64) DEFAULT 'default' NOT NULL,
	"title" varchar(255) NOT NULL,
	"chapter_number" integer NOT NULL,
	"volume_id" varchar(128) NOT NULL,
	"volume_title" varchar(255) NOT NULL,
	"book_id" varchar(128) NOT NULL,
	"book_title" varchar(255) NOT NULL,
	"audio_url" varchar(2048) NOT NULL,
	"duration_seconds" double precision NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "broadcast_timeline_segments" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"broadcast_id" varchar(36) NOT NULL,
	"item_id" varchar(36) NOT NULL,
	"program_start_seconds" integer NOT NULL,
	"program_end_seconds" integer,
	"audio_start_seconds" double precision DEFAULT 0 NOT NULL,
	"audio_end_seconds" double precision,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "broadcasts" ADD COLUMN "current_item_id" varchar(36);--> statement-breakpoint
ALTER TABLE "broadcast_items" ADD CONSTRAINT "broadcast_items_broadcast_id_broadcasts_id_fk" FOREIGN KEY ("broadcast_id") REFERENCES "public"."broadcasts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "broadcast_items" ADD CONSTRAINT "broadcast_items_chapter_id_chapters_id_fk" FOREIGN KEY ("chapter_id") REFERENCES "public"."chapters"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "broadcast_timeline_segments" ADD CONSTRAINT "broadcast_timeline_segments_broadcast_id_broadcasts_id_fk" FOREIGN KEY ("broadcast_id") REFERENCES "public"."broadcasts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "broadcast_timeline_segments" ADD CONSTRAINT "broadcast_timeline_segments_item_id_broadcast_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."broadcast_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "broadcast_items_broadcast_position_idx" ON "broadcast_items" USING btree ("broadcast_id","position");--> statement-breakpoint
CREATE INDEX "broadcast_items_chapter_idx" ON "broadcast_items" USING btree ("chapter_id");--> statement-breakpoint
CREATE INDEX "broadcast_timeline_program_idx" ON "broadcast_timeline_segments" USING btree ("broadcast_id","program_start_seconds");--> statement-breakpoint
CREATE INDEX "broadcast_timeline_item_idx" ON "broadcast_timeline_segments" USING btree ("item_id");--> statement-breakpoint
INSERT INTO "broadcast_items" ("id", "broadcast_id", "position", "chapter_id", "version_id", "title", "chapter_number", "volume_id", "volume_title", "book_id", "book_title", "audio_url", "duration_seconds")
SELECT gen_random_uuid()::text, b.id, 0, b.chapter_id, b.version_id, c.title, c.chapter_number, v.id, v.title, bk.id, bk.title, COALESCE(cav.audio_url, c.audio_url), COALESCE(cav.duration_seconds, c.duration_seconds)
FROM broadcasts b
JOIN chapters c ON c.id = b.chapter_id
JOIN volumes v ON v.id = c.volume_id
JOIN books bk ON bk.id = v.book_id
LEFT JOIN chapter_audio_versions cav ON cav.chapter_id = b.chapter_id AND cav.version_id = b.version_id;
--> statement-breakpoint
UPDATE broadcasts b SET current_item_id = bi.id
FROM broadcast_items bi
WHERE bi.broadcast_id = b.id AND bi.position = 0 AND b.current_item_id IS NULL;
