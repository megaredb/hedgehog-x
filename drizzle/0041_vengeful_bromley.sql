ALTER TABLE "broadcasts" ADD COLUMN "host_user_id" text;--> statement-breakpoint
ALTER TABLE "broadcasts" ADD COLUMN "playback_position_seconds" integer;--> statement-breakpoint
ALTER TABLE "broadcasts" ADD COLUMN "playback_updated_at" timestamp;--> statement-breakpoint
ALTER TABLE "broadcasts" ADD COLUMN "playback_playing" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "broadcasts" ADD COLUMN "active_illustration_id" varchar(128);--> statement-breakpoint
ALTER TABLE "broadcasts" ADD CONSTRAINT "broadcasts_host_user_id_user_id_fk" FOREIGN KEY ("host_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "broadcasts_host_idx" ON "broadcasts" USING btree ("host_user_id");