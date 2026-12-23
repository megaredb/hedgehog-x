CREATE TABLE "drive_import_jobs" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"folder_id" varchar(128) NOT NULL,
	"volume_id" varchar(128) NOT NULL,
	"book_id" varchar(128) NOT NULL,
	"status" varchar(16) DEFAULT 'queued' NOT NULL,
	"error" text,
	"max_bytes" bigint NOT NULL,
	"items" jsonb NOT NULL,
	"lease_owner" varchar(64),
	"lease_expires_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"started_at" timestamp,
	"finished_at" timestamp,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "presence_entries" (
	"key" varchar(200) PRIMARY KEY NOT NULL,
	"user_id" text,
	"anonymous_id" varchar(64),
	"client_id" varchar(64) NOT NULL,
	"last_seen_at" timestamp NOT NULL,
	"track" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "telegram_message_deletions" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"chat_id" varchar(64) NOT NULL,
	"message_id" bigint NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp DEFAULT now() NOT NULL,
	"last_error" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ton_proof_nonces" (
	"nonce" varchar(128) PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "broadcast_sticker_packs" ADD COLUMN "import_lease_owner" varchar(64);--> statement-breakpoint
ALTER TABLE "broadcast_sticker_packs" ADD COLUMN "import_lease_expires_at" timestamp;--> statement-breakpoint
ALTER TABLE "broadcast_sticker_packs" ADD COLUMN "import_uploaded_by" text;--> statement-breakpoint
ALTER TABLE "telegram_deliveries" ADD COLUMN "lease_owner" varchar(64);--> statement-breakpoint
ALTER TABLE "telegram_deliveries" ADD COLUMN "lease_expires_at" timestamp;--> statement-breakpoint
ALTER TABLE "drive_import_jobs" ADD CONSTRAINT "drive_import_jobs_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "drive_import_jobs_queue_idx" ON "drive_import_jobs" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "drive_import_jobs_owner_idx" ON "drive_import_jobs" USING btree ("owner_id");--> statement-breakpoint
CREATE UNIQUE INDEX "drive_import_jobs_active_owner_idx" ON "drive_import_jobs" USING btree ("owner_id") WHERE "drive_import_jobs"."status" in ('queued', 'running');--> statement-breakpoint
CREATE INDEX "presence_entries_last_seen_idx" ON "presence_entries" USING btree ("last_seen_at");--> statement-breakpoint
CREATE INDEX "presence_entries_user_idx" ON "presence_entries" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "presence_entries_anonymous_idx" ON "presence_entries" USING btree ("anonymous_id");--> statement-breakpoint
CREATE UNIQUE INDEX "telegram_message_deletions_target_unique" ON "telegram_message_deletions" USING btree ("chat_id","message_id");--> statement-breakpoint
CREATE INDEX "telegram_message_deletions_queue_idx" ON "telegram_message_deletions" USING btree ("next_attempt_at");--> statement-breakpoint
CREATE INDEX "ton_proof_nonces_expires_idx" ON "ton_proof_nonces" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "telegram_deliveries_lease_idx" ON "telegram_deliveries" USING btree ("status","lease_expires_at");