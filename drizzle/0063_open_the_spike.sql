CREATE TABLE "broadcast_gifs" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"title" varchar(120) NOT NULL,
	"media_url" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "broadcast_reaction_emojis" (
	"emoji" varchar(32) PRIMARY KEY NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "broadcast_sticker_packs" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"title" varchar(120) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "broadcast_stickers" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"pack_id" varchar(36) NOT NULL,
	"media_url" text NOT NULL,
	"media_type" varchar(16) DEFAULT 'webp' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "broadcast_messages" ADD COLUMN "sticker_id" varchar(36);--> statement-breakpoint
ALTER TABLE "broadcast_messages" ADD COLUMN "gif_id" varchar(36);--> statement-breakpoint
ALTER TABLE "broadcast_stickers" ADD CONSTRAINT "broadcast_stickers_pack_id_broadcast_sticker_packs_id_fk" FOREIGN KEY ("pack_id") REFERENCES "public"."broadcast_sticker_packs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "broadcast_stickers_pack_idx" ON "broadcast_stickers" USING btree ("pack_id","sort_order");
--> statement-breakpoint
INSERT INTO "broadcast_reaction_emojis" ("emoji", "sort_order") VALUES
	('🔥', 0),
	('👌', 1),
	('🤣', 2),
	('🤯', 3),
	('🤝', 4),
	('❤️', 5),
	('👍', 6),
	('😁', 7),
	('😂', 8),
	('😍', 9),
	('🥰', 10),
	('😎', 11),
	('🤔', 12),
	('😢', 13),
	('😡', 14),
	('🥳', 15),
	('👏', 16),
	('🙏', 17),
	('💯', 18),
	('🎉', 19)
ON CONFLICT ("emoji") DO NOTHING;
