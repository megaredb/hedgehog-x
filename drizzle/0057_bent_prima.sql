CREATE TABLE "user_visit_days" (
	"user_id" text NOT NULL,
	"date" varchar(10) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "user_visit_days_user_id_date_pk" PRIMARY KEY("user_id","date")
);
--> statement-breakpoint
ALTER TABLE "volumes" ADD COLUMN "published" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "user_visit_days" ADD CONSTRAINT "user_visit_days_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "user_visit_days_date_idx" ON "user_visit_days" USING btree ("date");
--> statement-breakpoint
-- Days with recorded listening are also historical site-visit days.
INSERT INTO "user_visit_days" ("user_id", "date")
SELECT DISTINCT "user_id", "date" FROM "daily_listening_stats" WHERE "user_id" IS NOT NULL
ON CONFLICT DO NOTHING;
