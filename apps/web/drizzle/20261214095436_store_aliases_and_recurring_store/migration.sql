CREATE TABLE "store_aliases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"normalized_name" text NOT NULL,
	"store_name" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "recurring" ADD COLUMN "store" text;--> statement-breakpoint
CREATE UNIQUE INDEX "store_aliases_user_id_normalized_name_unique" ON "store_aliases" ("user_id","normalized_name");--> statement-breakpoint
CREATE INDEX "store_aliases_user_id_store_name_idx" ON "store_aliases" ("user_id","store_name");--> statement-breakpoint
ALTER TABLE "store_aliases" ADD CONSTRAINT "store_aliases_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;