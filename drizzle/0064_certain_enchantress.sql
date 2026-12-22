CREATE TABLE "broadcast_gif_packs" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"title" varchar(120) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "broadcast_gifs" ADD COLUMN "pack_id" varchar(36);--> statement-breakpoint
ALTER TABLE "broadcast_stickers" ADD COLUMN "is_active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "broadcast_gifs" ADD CONSTRAINT "broadcast_gifs_pack_id_broadcast_gif_packs_id_fk" FOREIGN KEY ("pack_id") REFERENCES "public"."broadcast_gif_packs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "broadcast_gifs_pack_idx" ON "broadcast_gifs" USING btree ("pack_id","sort_order");
--> statement-breakpoint
INSERT INTO "broadcast_gif_packs" ("id", "title", "is_active", "sort_order") VALUES ('b0000000-0000-4000-8000-000000000001', 'Docker Cleanup', true, 0) ON CONFLICT ("id") DO NOTHING;--> statement-breakpoint
UPDATE "broadcast_gifs" SET "pack_id" = 'b0000000-0000-4000-8000-000000000001' WHERE "pack_id" IS NULL;
