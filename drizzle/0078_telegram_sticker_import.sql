ALTER TABLE "broadcast_sticker_packs" ADD COLUMN "source" varchar(16) DEFAULT 'manual' NOT NULL;--> statement-breakpoint
ALTER TABLE "broadcast_sticker_packs" ADD COLUMN "telegram_set_name" varchar(64);--> statement-breakpoint
ALTER TABLE "broadcast_sticker_packs" ADD COLUMN "telegram_sticker_type" varchar(16);--> statement-breakpoint
ALTER TABLE "broadcast_sticker_packs" ADD COLUMN "import_state" varchar(16) DEFAULT 'ready' NOT NULL;--> statement-breakpoint
ALTER TABLE "broadcast_sticker_packs" ADD COLUMN "import_total" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "broadcast_sticker_packs" ADD COLUMN "import_done" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "broadcast_sticker_packs" ADD COLUMN "import_error" text;--> statement-breakpoint
ALTER TABLE "broadcast_sticker_packs" ADD COLUMN "last_synced_at" timestamp;--> statement-breakpoint
ALTER TABLE "broadcast_stickers" ADD COLUMN "telegram_file_id" text;--> statement-breakpoint
ALTER TABLE "broadcast_stickers" ADD COLUMN "telegram_file_unique_id" varchar(128);--> statement-breakpoint
ALTER TABLE "broadcast_stickers" ADD COLUMN "width" integer;--> statement-breakpoint
ALTER TABLE "broadcast_stickers" ADD COLUMN "height" integer;--> statement-breakpoint
ALTER TABLE "broadcast_stickers" ADD COLUMN "file_size" integer;--> statement-breakpoint
ALTER TABLE "broadcast_stickers" ADD COLUMN "source_removed_at" timestamp;--> statement-breakpoint
CREATE UNIQUE INDEX "broadcast_sticker_packs_telegram_set_idx" ON "broadcast_sticker_packs" USING btree ("telegram_set_name");--> statement-breakpoint
CREATE UNIQUE INDEX "broadcast_stickers_telegram_unique_idx" ON "broadcast_stickers" USING btree ("pack_id","telegram_file_unique_id");