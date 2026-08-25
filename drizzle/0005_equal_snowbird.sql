ALTER TABLE "positions" ADD COLUMN "share_token" varchar(64);--> statement-breakpoint
ALTER TABLE "positions" ADD COLUMN "share_hide_amount" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "positions" ADD COLUMN "shared_at" timestamp (6) with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_positions_share_token" ON "positions" USING btree ("share_token");