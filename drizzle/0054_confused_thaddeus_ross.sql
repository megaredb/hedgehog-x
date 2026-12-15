CREATE TABLE "app_error_logs" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"source" varchar(16) NOT NULL,
	"level" varchar(16) DEFAULT 'error' NOT NULL,
	"message" text NOT NULL,
	"stack" text,
	"route" varchar(255),
	"url" varchar(1024),
	"method" varchar(16),
	"status" integer,
	"user_id" text,
	"user_agent" varchar(512),
	"fingerprint" varchar(64) NOT NULL,
	"occurrences" integer DEFAULT 1 NOT NULL,
	"first_seen_at" timestamp DEFAULT now() NOT NULL,
	"last_seen_at" timestamp DEFAULT now() NOT NULL,
	"resolved_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "broadcast_chat_mutes" (
	"broadcast_id" varchar(36) NOT NULL,
	"user_id" text NOT NULL,
	"muted_by" text,
	"expires_at" timestamp,
	"reason" varchar(240),
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "broadcast_chat_mutes_broadcast_id_user_id_pk" PRIMARY KEY("broadcast_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "user_preferences" (
	"user_id" text PRIMARY KEY NOT NULL,
	"theme" varchar(16),
	"sidebar_collapsed" boolean,
	"seek_step" integer,
	"playback_rate" double precision,
	"auto_advance" boolean,
	"wake_lock" boolean,
	"reduce_motion" boolean,
	"volume" double precision,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "broadcast_messages" ADD COLUMN "deleted_at" timestamp;--> statement-breakpoint
ALTER TABLE "broadcast_messages" ADD COLUMN "deleted_by" text;--> statement-breakpoint
ALTER TABLE "broadcasts" ADD COLUMN "chat_slow_mode_seconds" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "broadcasts" ADD COLUMN "pinned_message_id" varchar(36);--> statement-breakpoint
ALTER TABLE "app_error_logs" ADD CONSTRAINT "app_error_logs_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "broadcast_chat_mutes" ADD CONSTRAINT "broadcast_chat_mutes_broadcast_id_broadcasts_id_fk" FOREIGN KEY ("broadcast_id") REFERENCES "public"."broadcasts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "broadcast_chat_mutes" ADD CONSTRAINT "broadcast_chat_mutes_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "broadcast_chat_mutes" ADD CONSTRAINT "broadcast_chat_mutes_muted_by_user_id_fk" FOREIGN KEY ("muted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "app_error_logs_fingerprint_idx" ON "app_error_logs" USING btree ("fingerprint");--> statement-breakpoint
CREATE INDEX "app_error_logs_resolved_last_seen_idx" ON "app_error_logs" USING btree ("resolved_at","last_seen_at");--> statement-breakpoint
CREATE INDEX "app_error_logs_source_idx" ON "app_error_logs" USING btree ("source");--> statement-breakpoint
CREATE INDEX "broadcast_chat_mutes_broadcast_idx" ON "broadcast_chat_mutes" USING btree ("broadcast_id");--> statement-breakpoint
ALTER TABLE "broadcast_messages" ADD CONSTRAINT "broadcast_messages_deleted_by_user_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "broadcast_messages_broadcast_active_idx" ON "broadcast_messages" USING btree ("broadcast_id","deleted_at","created_at");