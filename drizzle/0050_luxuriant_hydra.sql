CREATE TABLE "user_crypto_wallets" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"address" varchar(128) NOT NULL,
	"address_raw" varchar(80) NOT NULL,
	"network" varchar(16) DEFAULT 'ton' NOT NULL,
	"app_name" varchar(64),
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_crypto_wallets" ADD CONSTRAINT "user_crypto_wallets_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "user_crypto_wallets_address_raw_idx" ON "user_crypto_wallets" USING btree ("address_raw");--> statement-breakpoint
CREATE INDEX "user_crypto_wallets_user_id_idx" ON "user_crypto_wallets" USING btree ("user_id");