CREATE TABLE "shared_clip_views" (
	"clip_id" varchar(16) NOT NULL,
	"viewer_key" varchar(80) NOT NULL,
	"viewed_on" date NOT NULL,
	CONSTRAINT "shared_clip_views_clip_id_viewer_key_viewed_on_pk" PRIMARY KEY("clip_id","viewer_key","viewed_on")
);
--> statement-breakpoint
ALTER TABLE "shared_clips" ADD COLUMN "is_public" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "shared_clip_views" ADD CONSTRAINT "shared_clip_views_clip_id_shared_clips_id_fk" FOREIGN KEY ("clip_id") REFERENCES "public"."shared_clips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "shared_clip_views_clip_idx" ON "shared_clip_views" USING btree ("clip_id");--> statement-breakpoint
DELETE FROM "shared_clips" a
USING "shared_clips" b
WHERE a.ctid < b.ctid
	AND a.user_id IS NOT DISTINCT FROM b.user_id
	AND a.chapter_id = b.chapter_id
	AND a.version_id = b.version_id
	AND a.start_seconds = b.start_seconds
	AND a.end_seconds = b.end_seconds;
--> statement-breakpoint
CREATE UNIQUE INDEX "shared_clips_owner_unique" ON "shared_clips" USING btree ("user_id","chapter_id","version_id","start_seconds","end_seconds");