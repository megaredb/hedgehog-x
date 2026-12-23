CREATE TABLE "telegram_file_cache" (
	"cache_key" varchar(64) PRIMARY KEY NOT NULL,
	"file_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "telegram_deliveries" ADD COLUMN "image_url" varchar(2048);