CREATE TABLE "business_profile_daily" (
	"day" date NOT NULL,
	"metric" text NOT NULL,
	"value" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "business_profile_daily_day_metric_pk" PRIMARY KEY("day","metric")
);
