CREATE TABLE "telegram_deliveries" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"notification_id" varchar(36) NOT NULL,
	"user_id" text NOT NULL,
	"chat_id" varchar(64) NOT NULL,
	"text" text NOT NULL,
	"disable_notification" boolean DEFAULT false NOT NULL,
	"status" varchar(16) DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp DEFAULT now() NOT NULL,
	"last_error" text,
	"sent_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_preferences" ADD COLUMN "proposal_notifications" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD COLUMN "broadcast_notifications" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD COLUMN "telegram_notifications" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD COLUMN "telegram_quiet" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "telegram_deliveries" ADD CONSTRAINT "telegram_deliveries_notification_id_notifications_id_fk" FOREIGN KEY ("notification_id") REFERENCES "public"."notifications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "telegram_deliveries" ADD CONSTRAINT "telegram_deliveries_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "telegram_deliveries_notification_unique" ON "telegram_deliveries" USING btree ("notification_id");--> statement-breakpoint
CREATE INDEX "telegram_deliveries_queue_idx" ON "telegram_deliveries" USING btree ("status","next_attempt_at");--> statement-breakpoint
CREATE INDEX "telegram_deliveries_chat_idx" ON "telegram_deliveries" USING btree ("chat_id","sent_at");