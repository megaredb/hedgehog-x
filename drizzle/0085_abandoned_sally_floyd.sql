ALTER TABLE "user_preferences" ADD COLUMN "snowfall" boolean;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "anonymous_in_donors_list" boolean DEFAULT false NOT NULL;