ALTER TABLE "user" ADD COLUMN "show_in_donors_list" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "show_donation_amount" boolean DEFAULT false NOT NULL;