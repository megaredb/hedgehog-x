CREATE TABLE "sync_room_messages" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"room_id" varchar(16) NOT NULL,
	"user_id" text,
	"body" varchar(500) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sync_room_participants" (
	"room_id" varchar(16) NOT NULL,
	"user_id" text NOT NULL,
	"role" varchar(16) DEFAULT 'guest' NOT NULL,
	"joined_at" timestamp DEFAULT now() NOT NULL,
	"last_seen_at" timestamp DEFAULT now() NOT NULL,
	"left_at" timestamp,
	CONSTRAINT "sync_room_participants_room_id_user_id_pk" PRIMARY KEY("room_id","user_id"),
	CONSTRAINT "sync_room_participants_role_check" CHECK ("sync_room_participants"."role" IN ('host', 'subscriber', 'guest'))
);
--> statement-breakpoint
CREATE TABLE "sync_room_reactions" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"room_id" varchar(16) NOT NULL,
	"user_id" text,
	"emoji" varchar(8) NOT NULL,
	"timestamp_seconds" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "sync_room_reactions_ts_check" CHECK ("sync_room_reactions"."timestamp_seconds" >= 0)
);
--> statement-breakpoint
CREATE TABLE "sync_rooms" (
	"id" varchar(16) PRIMARY KEY NOT NULL,
	"owner_user_id" text NOT NULL,
	"chapter_id" varchar(128) NOT NULL,
	"version_id" varchar(64) DEFAULT 'default' NOT NULL,
	"title" varchar(160) NOT NULL,
	"is_playing" boolean DEFAULT false NOT NULL,
	"position_seconds" double precision DEFAULT 0 NOT NULL,
	"playback_rate" double precision DEFAULT 1 NOT NULL,
	"state_updated_at" timestamp DEFAULT now() NOT NULL,
	"max_free_guests" integer DEFAULT 3 NOT NULL,
	"chat_enabled" boolean DEFAULT true NOT NULL,
	"status" varchar(16) DEFAULT 'active' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "sync_rooms_max_guests_check" CHECK ("sync_rooms"."max_free_guests" >= 0 AND "sync_rooms"."max_free_guests" <= 50),
	CONSTRAINT "sync_rooms_status_check" CHECK ("sync_rooms"."status" IN ('active', 'closed'))
);
--> statement-breakpoint
ALTER TABLE "sync_room_messages" ADD CONSTRAINT "sync_room_messages_room_id_sync_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."sync_rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync_room_messages" ADD CONSTRAINT "sync_room_messages_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync_room_participants" ADD CONSTRAINT "sync_room_participants_room_id_sync_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."sync_rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync_room_participants" ADD CONSTRAINT "sync_room_participants_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync_room_reactions" ADD CONSTRAINT "sync_room_reactions_room_id_sync_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."sync_rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync_room_reactions" ADD CONSTRAINT "sync_room_reactions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync_rooms" ADD CONSTRAINT "sync_rooms_owner_user_id_user_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync_rooms" ADD CONSTRAINT "sync_rooms_chapter_id_chapters_id_fk" FOREIGN KEY ("chapter_id") REFERENCES "public"."chapters"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "sync_room_messages_room_created_idx" ON "sync_room_messages" USING btree ("room_id","created_at");--> statement-breakpoint
CREATE INDEX "sync_room_participants_room_seen_idx" ON "sync_room_participants" USING btree ("room_id","last_seen_at");--> statement-breakpoint
CREATE INDEX "sync_room_reactions_room_ts_idx" ON "sync_room_reactions" USING btree ("room_id","timestamp_seconds");--> statement-breakpoint
CREATE INDEX "sync_rooms_owner_status_idx" ON "sync_rooms" USING btree ("owner_user_id","status");--> statement-breakpoint
CREATE INDEX "sync_rooms_chapter_idx" ON "sync_rooms" USING btree ("chapter_id");