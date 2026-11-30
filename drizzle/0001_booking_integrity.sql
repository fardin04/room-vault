-- Layer 3 of overlap defence: the database makes double booking impossible.
CREATE EXTENSION IF NOT EXISTS btree_gist;
--> statement-breakpoint
ALTER TABLE "bookings"
  ADD COLUMN "during" tstzrange GENERATED ALWAYS AS (tstzrange("start_at", "end_at", '[)')) STORED;
--> statement-breakpoint
-- No two ACTIVE bookings for the same room may have overlapping ranges.
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_no_overlap"
  EXCLUDE USING gist ("room_id" WITH =, "during" WITH &&) WHERE ("status" IN ('pending', 'approved'));
--> statement-breakpoint
-- Defence in depth: impossible durations cannot exist in the table.
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_valid_range" CHECK ("end_at" > "start_at");
--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_max_12h" CHECK ("end_at" - "start_at" <= interval '12 hours');
--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_min_30m" CHECK ("end_at" - "start_at" >= interval '30 minutes');
--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_attendees_positive" CHECK ("attendees" > 0);
