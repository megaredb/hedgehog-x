ALTER TABLE "volumes" ALTER COLUMN "volume_number" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "volumes" ADD COLUMN "sort_order" integer DEFAULT 0 NOT NULL;

-- Preserve the current display order independently from the public number.
UPDATE "volumes" SET "sort_order" = COALESCE("volume_number", "sort_order");

-- Fanfic/unofficial volumes are kept in the same position, but lose the number.
UPDATE "volumes" SET "volume_number" = NULL
WHERE lower("title") = lower('Тёмная звезда');

-- Renumber official volumes contiguously without unique-index collisions.
UPDATE "volumes" SET "volume_number" = -"volume_number"
WHERE "volume_number" IS NOT NULL;

WITH ranked AS (
	SELECT "id", row_number() OVER (PARTITION BY "book_id" ORDER BY "sort_order", "id") AS rn
	FROM "volumes"
	WHERE "volume_number" IS NOT NULL
)
UPDATE "volumes" AS v SET "volume_number" = ranked.rn
FROM ranked WHERE v."id" = ranked."id";

