CREATE TABLE "tag_aliases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"tag_id" uuid NOT NULL,
	"name" text NOT NULL,
	"normalized_name" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "report_insight_dismissals" (
	"user_id" text,
	"kind" text,
	"subject" text,
	"name" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "report_insight_dismissals_pkey" PRIMARY KEY("user_id","kind","subject")
);
--> statement-breakpoint
CREATE UNIQUE INDEX "tag_aliases_tag_id_normalized_name_unique" ON "tag_aliases" ("tag_id","normalized_name");--> statement-breakpoint
CREATE INDEX "tag_aliases_normalized_name_idx" ON "tag_aliases" ("normalized_name");--> statement-breakpoint
ALTER TABLE "tag_aliases" ADD CONSTRAINT "tag_aliases_tag_id_tags_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "tags"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "report_insight_dismissals" ADD CONSTRAINT "report_insight_dismissals_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;