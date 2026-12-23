CREATE TABLE "anonymous_listen_quotas" (
	"quota_key" text NOT NULL,
	"window_start" timestamp NOT NULL,
	"used" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "anonymous_listen_quotas_quota_key_window_start_pk" PRIMARY KEY("quota_key","window_start")
);
--> statement-breakpoint
CREATE TABLE "listening_daily_credits" (
	"date" varchar(10) NOT NULL,
	"listener_key" text NOT NULL,
	"chapter_id" varchar(128) NOT NULL,
	"credited_seconds" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "listening_daily_credits_date_listener_key_chapter_id_pk" PRIMARY KEY("date","listener_key","chapter_id")
);
--> statement-breakpoint
ALTER TABLE "listening_daily_credits" ADD CONSTRAINT "listening_daily_credits_chapter_id_chapters_id_fk" FOREIGN KEY ("chapter_id") REFERENCES "public"."chapters"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "anonymous_listen_quotas_window_idx" ON "anonymous_listen_quotas" USING btree ("window_start");--> statement-breakpoint
-- Legacy concurrent heartbeats could insert several rows for one logical session.
-- Fold their listened seconds / heatmap flag into the oldest row before the
-- unique key is enforced (keeps totals intact and lets the constraint build).
WITH ranked AS (
	SELECT
		"id",
		first_value("id") OVER (
			PARTITION BY "user_id", "chapter_id", "version_id", "started_at"
			ORDER BY "created_at", "id"
		) AS "keep_id",
		sum("listened_seconds") OVER (
			PARTITION BY "user_id", "chapter_id", "version_id", "started_at"
		) AS "total_seconds",
		bool_or("has_heatmap_data") OVER (
			PARTITION BY "user_id", "chapter_id", "version_id", "started_at"
		) AS "has_heatmap"
	FROM "listening_sessions"
),
merged AS (
	SELECT DISTINCT "keep_id", "total_seconds", "has_heatmap" FROM ranked
)
UPDATE "listening_sessions" AS ls
SET "listened_seconds" = m."total_seconds",
	"has_heatmap_data" = m."has_heatmap"
FROM merged AS m
WHERE ls."id" = m."keep_id"
	AND (
		ls."listened_seconds" <> m."total_seconds"
		OR ls."has_heatmap_data" <> m."has_heatmap"
	);--> statement-breakpoint
DELETE FROM "listening_sessions" AS ls
USING (
	SELECT
		"id",
		first_value("id") OVER (
			PARTITION BY "user_id", "chapter_id", "version_id", "started_at"
			ORDER BY "created_at", "id"
		) AS "keep_id"
	FROM "listening_sessions"
) AS ranked
WHERE ls."id" = ranked."id" AND ranked."id" <> ranked."keep_id";--> statement-breakpoint
ALTER TABLE "listening_sessions" ADD CONSTRAINT "listening_sessions_logical_unique" UNIQUE NULLS NOT DISTINCT("user_id","chapter_id","version_id","started_at");
