ALTER TABLE "user_preferences" ADD COLUMN "broadcast_official_notifications" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD COLUMN "broadcast_community_notifications" boolean DEFAULT true NOT NULL;
--> statement-breakpoint
UPDATE "user_preferences" SET "broadcast_official_notifications" = "broadcast_notifications", "broadcast_community_notifications" = "broadcast_notifications";
