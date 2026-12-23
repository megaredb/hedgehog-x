ALTER TABLE "push_subscriptions" ADD COLUMN "quiet" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "telegram_deliveries" ADD COLUMN "buttons" jsonb;--> statement-breakpoint
UPDATE "push_subscriptions" AS ps
SET "quiet" = up."push_quiet"
FROM "user_preferences" AS up
WHERE up."user_id" = ps."user_id";--> statement-breakpoint
DELETE FROM "push_subscriptions" AS ps
USING "user_preferences" AS up
WHERE up."user_id" = ps."user_id" AND up."push_notifications" = false;--> statement-breakpoint
ALTER TABLE "user_preferences" DROP COLUMN "push_notifications";--> statement-breakpoint
ALTER TABLE "user_preferences" DROP COLUMN "push_quiet";
