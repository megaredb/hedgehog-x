ALTER TABLE "notifications" ALTER COLUMN "chapter_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "title" varchar(255);--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "body" text;--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "href" varchar(1024);--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "image_url" varchar(2048);--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "dedupe_key" varchar(255);--> statement-breakpoint
UPDATE "notifications" SET "dedupe_key" = "kind" || ':' || "chapter_id" WHERE "dedupe_key" IS NULL;--> statement-breakpoint
ALTER TABLE "notifications" ALTER COLUMN "dedupe_key" SET NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_user_dedupe_unique" ON "notifications" USING btree ("user_id","dedupe_key");