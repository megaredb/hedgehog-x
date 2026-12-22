ALTER TABLE "broadcast_gif_packs" ADD COLUMN "cover_gif_id" varchar(36);--> statement-breakpoint
ALTER TABLE "broadcast_sticker_packs" ADD COLUMN "cover_sticker_id" varchar(36);--> statement-breakpoint
ALTER TABLE "broadcast_stickers" ADD COLUMN "emoji" varchar(32);