ALTER TABLE "broadcast_messages" ADD COLUMN "tagged_moment_keys" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "broadcast_messages" ADD COLUMN "edited_at" timestamp;