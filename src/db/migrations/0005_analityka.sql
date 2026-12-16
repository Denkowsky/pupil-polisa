CREATE TABLE "advisor_questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"question" text NOT NULL,
	"topic" text NOT NULL,
	"offers" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "heatmap_clicks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"path" text NOT NULL,
	"viewport" text NOT NULL,
	"x" real NOT NULL,
	"y" real NOT NULL,
	"element" text NOT NULL,
	"interactive" boolean NOT NULL,
	"rage" boolean NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "heatmap_views" (
	"path" text NOT NULL,
	"viewport" text NOT NULL,
	"day" date NOT NULL,
	"views" integer DEFAULT 0 NOT NULL,
	"reached25" integer DEFAULT 0 NOT NULL,
	"reached50" integer DEFAULT 0 NOT NULL,
	"reached75" integer DEFAULT 0 NOT NULL,
	"reached100" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "heatmap_views_path_viewport_day_pk" PRIMARY KEY("path","viewport","day")
);
--> statement-breakpoint
CREATE TABLE "offer_clicks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"offer_id" uuid NOT NULL,
	"placement" text NOT NULL,
	"source_path" text,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "search_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source" text NOT NULL,
	"status" text NOT NULL,
	"rows" integer DEFAULT 0 NOT NULL,
	"error" text,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "search_stats" (
	"source" text NOT NULL,
	"day" date NOT NULL,
	"dimension" text NOT NULL,
	"key" text NOT NULL,
	"clicks" integer NOT NULL,
	"impressions" integer NOT NULL,
	"position" double precision,
	CONSTRAINT "search_stats_source_day_dimension_key_pk" PRIMARY KEY("source","day","dimension","key")
);
--> statement-breakpoint
ALTER TABLE "offer_clicks" ADD CONSTRAINT "offer_clicks_offer_id_offers_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."offers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "advisor_questions_created_idx" ON "advisor_questions" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "heatmap_clicks_page_idx" ON "heatmap_clicks" USING btree ("path","viewport","occurred_at");--> statement-breakpoint
CREATE INDEX "heatmap_clicks_occurred_idx" ON "heatmap_clicks" USING btree ("occurred_at");--> statement-breakpoint
CREATE INDEX "offer_clicks_occurred_idx" ON "offer_clicks" USING btree ("occurred_at");--> statement-breakpoint
CREATE INDEX "search_runs_started_idx" ON "search_runs" USING btree ("source","started_at");--> statement-breakpoint
CREATE INDEX "search_stats_report_idx" ON "search_stats" USING btree ("dimension","day");