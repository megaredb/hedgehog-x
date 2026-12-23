CREATE TABLE "listening_heatmap_buckets" (
	"chapter_id" varchar(128) NOT NULL,
	"version_id" varchar(64) DEFAULT 'default' NOT NULL,
	"bucket" integer NOT NULL,
	"weight" double precision DEFAULT 0 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "listening_heatmap_buckets_chapter_id_version_id_bucket_pk" PRIMARY KEY("chapter_id","version_id","bucket")
);
--> statement-breakpoint
ALTER TABLE "listening_sessions" ADD COLUMN "has_heatmap_data" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "listening_heatmap_buckets" ADD CONSTRAINT "listening_heatmap_buckets_chapter_id_chapters_id_fk" FOREIGN KEY ("chapter_id") REFERENCES "public"."chapters"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "listening_heatmap_bucket_chapter_idx" ON "listening_heatmap_buckets" USING btree ("chapter_id","version_id");