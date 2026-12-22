CREATE TABLE "broadcast_pin_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"broadcast_id" varchar(36) NOT NULL,
	"message_id" varchar(36),
	"action" varchar(16) NOT NULL,
	"actor_user_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "broadcast_pin_events" ADD CONSTRAINT "broadcast_pin_events_broadcast_id_broadcasts_id_fk" FOREIGN KEY ("broadcast_id") REFERENCES "public"."broadcasts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "broadcast_pin_events" ADD CONSTRAINT "broadcast_pin_events_message_id_broadcast_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."broadcast_messages"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "broadcast_pin_events" ADD CONSTRAINT "broadcast_pin_events_actor_user_id_user_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "broadcast_pin_events_time_idx" ON "broadcast_pin_events" USING btree ("broadcast_id","created_at","id");