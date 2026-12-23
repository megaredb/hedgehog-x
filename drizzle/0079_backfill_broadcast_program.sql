WITH legacy AS (
  SELECT
    b.id AS broadcast_id,
    b.chapter_id,
    b.version_id,
    c.title,
    c.chapter_number,
    v.id AS volume_id,
    v.title AS volume_title,
    bk.id AS book_id,
    bk.title AS book_title,
    COALESCE(cav.audio_url, c.audio_url) AS audio_url,
    COALESCE(cav.duration_seconds, c.duration_seconds) AS duration_seconds
  FROM broadcasts b
  JOIN chapters c ON c.id = b.chapter_id
  JOIN volumes v ON v.id = c.volume_id
  JOIN books bk ON bk.id = v.book_id
  LEFT JOIN chapter_audio_versions cav
    ON cav.chapter_id = b.chapter_id AND cav.version_id = b.version_id
  WHERE NOT EXISTS (SELECT 1 FROM broadcast_items bi WHERE bi.broadcast_id = b.id)
)
INSERT INTO broadcast_items (
  id, broadcast_id, position, chapter_id, version_id,
  title, chapter_number, volume_id, volume_title, book_id, book_title,
  audio_url, duration_seconds
)
SELECT
  gen_random_uuid()::text, broadcast_id, 0, chapter_id, version_id,
  title, chapter_number, volume_id, volume_title, book_id, book_title,
  audio_url, duration_seconds
FROM legacy;
--> statement-breakpoint
UPDATE broadcasts b
SET current_item_id = i.id
FROM (
  SELECT DISTINCT ON (broadcast_id) broadcast_id, id
  FROM broadcast_items
  ORDER BY broadcast_id, position, created_at, id
) i
WHERE i.broadcast_id = b.id AND b.current_item_id IS NULL;
--> statement-breakpoint
WITH ordered AS (
  SELECT
    bi.broadcast_id,
    bi.id AS item_id,
    SUM(bi.duration_seconds) OVER (
      PARTITION BY bi.broadcast_id
      ORDER BY bi.position, bi.created_at, bi.id
      ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
    ) - bi.duration_seconds AS audio_start_seconds,
    SUM(bi.duration_seconds) OVER (
      PARTITION BY bi.broadcast_id
      ORDER BY bi.position, bi.created_at, bi.id
      ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
    ) AS audio_end_seconds,
    GREATEST(0, EXTRACT(EPOCH FROM (b.ended_at - b.started_at)))::double precision AS elapsed_seconds
  FROM broadcast_items bi
  JOIN broadcasts b ON b.id = bi.broadcast_id
  WHERE b.host_user_id IS NULL
    AND b.started_at IS NOT NULL
    AND b.ended_at IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM broadcast_timeline_segments s WHERE s.broadcast_id = b.id)
)
INSERT INTO broadcast_timeline_segments (
  id, broadcast_id, item_id, program_start_seconds, program_end_seconds,
  audio_start_seconds, audio_end_seconds, playback_rate
)
SELECT
  gen_random_uuid()::text,
  o.broadcast_id,
  o.item_id,
  FLOOR(o.audio_start_seconds)::int,
  FLOOR(LEAST(o.audio_end_seconds, o.elapsed_seconds))::int,
  o.audio_start_seconds,
  LEAST(o.audio_end_seconds, o.elapsed_seconds),
  1
FROM ordered o
WHERE FLOOR(LEAST(o.audio_end_seconds, o.elapsed_seconds)) > FLOOR(o.audio_start_seconds);
