ALTER TABLE "broadcast_timeline_segments" ADD COLUMN "playback_rate" double precision DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "broadcasts" ADD COLUMN "auto_start" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "broadcasts" ADD COLUMN "playback_rate" double precision DEFAULT 1 NOT NULL;