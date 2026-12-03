ALTER TABLE "chapter_audio_versions" ADD COLUMN "audio_size_bytes" bigint;--> statement-breakpoint
ALTER TABLE "chapters" ADD COLUMN "audio_size_bytes" bigint;--> statement-breakpoint
ALTER TABLE "volumes" ADD COLUMN "display_label" varchar(120);