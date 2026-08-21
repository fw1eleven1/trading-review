CREATE TYPE "public"."PositionSide" AS ENUM('LONG', 'SHORT');--> statement-breakpoint
CREATE TYPE "public"."PositionStatus" AS ENUM('OPEN', 'CLOSED');--> statement-breakpoint
CREATE TYPE "public"."TradeResult" AS ENUM('WIN', 'LOSS', 'DRAW');--> statement-breakpoint
CREATE TABLE "position_tags" (
	"position_id" uuid NOT NULL,
	"tag_id" uuid NOT NULL,
	CONSTRAINT "position_tags_position_id_tag_id_pk" PRIMARY KEY("position_id","tag_id")
);
--> statement-breakpoint
CREATE TABLE "positions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"ticker" varchar(50) NOT NULL,
	"side" "PositionSide" NOT NULL,
	"leverage" numeric(5, 2) DEFAULT '1.00' NOT NULL,
	"status" "PositionStatus" DEFAULT 'OPEN' NOT NULL,
	"entry_price" numeric(20, 8) NOT NULL,
	"entry_quantity" numeric(20, 8) NOT NULL,
	"entry_amount" numeric(20, 8) NOT NULL,
	"entry_at" timestamp (6) with time zone NOT NULL,
	"entry_image_url" varchar(1024),
	"exit_price" numeric(20, 8),
	"exit_at" timestamp (6) with time zone,
	"exit_image_url" varchar(1024),
	"pnl_amount" numeric(20, 8),
	"pnl_rate" numeric(10, 4),
	"result" "TradeResult",
	"memo" text,
	"created_at" timestamp (6) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (6) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tags" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" varchar(50) NOT NULL,
	"created_at" timestamp (6) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(255) NOT NULL,
	"created_at" timestamp (6) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "position_tags" ADD CONSTRAINT "position_tags_position_id_positions_id_fk" FOREIGN KEY ("position_id") REFERENCES "public"."positions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "position_tags" ADD CONSTRAINT "position_tags_tag_id_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "positions" ADD CONSTRAINT "positions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tags" ADD CONSTRAINT "tags_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_position_tags_tag" ON "position_tags" USING btree ("tag_id");--> statement-breakpoint
CREATE INDEX "idx_positions_user_exit" ON "positions" USING btree ("user_id","exit_at","status");--> statement-breakpoint
CREATE INDEX "idx_positions_user_entry" ON "positions" USING btree ("user_id","entry_at");--> statement-breakpoint
CREATE INDEX "idx_positions_user_ticker" ON "positions" USING btree ("user_id","ticker");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_tags_user_name" ON "tags" USING btree ("user_id","name");--> statement-breakpoint
CREATE INDEX "idx_tags_user" ON "tags" USING btree ("user_id");