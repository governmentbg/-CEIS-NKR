-- The previous registry holds no termination date, and none can be derived
-- without fabricating a legal date, so a concession migrated as terminated has
-- none. The termination use case still requires the date for every concession
-- it terminates. See docs/adr/0027-legacy-data-migration.md.
ALTER TABLE "concession" DROP CONSTRAINT "concession_terminated_on_check";

ALTER TABLE "concession" ADD CONSTRAINT "concession_terminated_on_check" CHECK (
    ("status" = 'TERMINATED') = ("terminatedOn" IS NOT NULL)
    OR ("isMigrated" AND "status" = 'TERMINATED')
);
