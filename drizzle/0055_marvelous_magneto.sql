CREATE TABLE "chapter_moments" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"chapter_id" varchar(128) NOT NULL,
	"version_id" varchar(64) DEFAULT 'default' NOT NULL,
	"title" varchar(255) NOT NULL,
	"timestamp_seconds" double precision DEFAULT 0 NOT NULL,
	"illustration_id" varchar(128),
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "media_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"url" text NOT NULL,
	"type" text NOT NULL,
	"folder" text NOT NULL,
	"original_name" text NOT NULL,
	"mime_type" text,
	"size_bytes" integer DEFAULT 0 NOT NULL,
	"width" integer,
	"height" integer,
	"blurhash" text,
	"theme_color" varchar(6),
	"duration_seconds" integer,
	"content_hash" varchar(64),
	"alt" text,
	"tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"book_id" varchar(128),
	"volume_id" varchar(128),
	"uploaded_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "media_assets_type_check" CHECK ("media_assets"."type" in ('image','audio','video','document'))
);
--> statement-breakpoint
CREATE TABLE "moment_submissions" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"chapter_id" varchar(128) NOT NULL,
	"version_id" varchar(64) DEFAULT 'default' NOT NULL,
	"action" varchar(16) DEFAULT 'create' NOT NULL,
	"target_moment_id" varchar(36),
	"illustration_id" varchar(128),
	"title" varchar(255) NOT NULL,
	"timestamp_seconds" double precision DEFAULT 0 NOT NULL,
	"note" text,
	"status" varchar(16) DEFAULT 'pending' NOT NULL,
	"reviewed_by" text,
	"reviewed_at" timestamp,
	"review_comment" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "moment_submissions_action_check" CHECK ("moment_submissions"."action" in ('create','update')),
	CONSTRAINT "moment_submissions_status_check" CHECK ("moment_submissions"."status" in ('pending','approved','rejected'))
);
--> statement-breakpoint
ALTER TABLE "user_preferences" ADD COLUMN "last_player_state" jsonb;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD COLUMN "field_timestamps" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "timecode_access" text DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "chapter_moments" ADD CONSTRAINT "chapter_moments_chapter_id_chapters_id_fk" FOREIGN KEY ("chapter_id") REFERENCES "public"."chapters"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "chapter_moments" ADD CONSTRAINT "chapter_moments_illustration_id_illustrations_id_fk" FOREIGN KEY ("illustration_id") REFERENCES "public"."illustrations"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "chapter_moments" ADD CONSTRAINT "chapter_moments_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_volume_id_volumes_id_fk" FOREIGN KEY ("volume_id") REFERENCES "public"."volumes"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_uploaded_by_user_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "moment_submissions" ADD CONSTRAINT "moment_submissions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "moment_submissions" ADD CONSTRAINT "moment_submissions_chapter_id_chapters_id_fk" FOREIGN KEY ("chapter_id") REFERENCES "public"."chapters"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "moment_submissions" ADD CONSTRAINT "moment_submissions_target_moment_id_chapter_moments_id_fk" FOREIGN KEY ("target_moment_id") REFERENCES "public"."chapter_moments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "moment_submissions" ADD CONSTRAINT "moment_submissions_illustration_id_illustrations_id_fk" FOREIGN KEY ("illustration_id") REFERENCES "public"."illustrations"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "moment_submissions" ADD CONSTRAINT "moment_submissions_reviewed_by_user_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "chapter_moments_chapter_version_time_idx" ON "chapter_moments" USING btree ("chapter_id","version_id","timestamp_seconds");--> statement-breakpoint
CREATE INDEX "chapter_moments_illustration_idx" ON "chapter_moments" USING btree ("illustration_id");--> statement-breakpoint
CREATE UNIQUE INDEX "media_assets_key_unique" ON "media_assets" USING btree ("key");--> statement-breakpoint
CREATE INDEX "media_assets_type_folder_created_idx" ON "media_assets" USING btree ("type","folder","created_at");--> statement-breakpoint
CREATE INDEX "media_assets_content_hash_idx" ON "media_assets" USING btree ("content_hash");--> statement-breakpoint
CREATE INDEX "media_assets_book_id_idx" ON "media_assets" USING btree ("book_id");--> statement-breakpoint
CREATE INDEX "media_assets_volume_id_idx" ON "media_assets" USING btree ("volume_id");--> statement-breakpoint
CREATE INDEX "moment_submissions_status_created_idx" ON "moment_submissions" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "moment_submissions_user_created_idx" ON "moment_submissions" USING btree ("user_id","created_at");--> statement-breakpoint
INSERT INTO "chapter_moments" ("id", "chapter_id", "version_id", "title", "timestamp_seconds", "illustration_id", "sort_order", "created_at", "updated_at")
SELECT ci."id", ci."chapter_id", 'default', COALESCE(NULLIF(i."caption", ''), 'Иллюстрация'), ci."show_at_seconds", ci."illustration_id", ci."sort_order", now(), now()
FROM "chapter_illustrations" ci
INNER JOIN "illustrations" i ON i."id" = ci."illustration_id"
ON CONFLICT ("id") DO NOTHING;
