-- The previous registry recorded no date for a suspension, and none can be
-- derived without fabricating a legal fact. A procedure migrated as suspended
-- therefore carries none; the suspend use case still sets it on every
-- procedure it suspends, and resuming clears it as usual. See
-- docs/adr/migration/migration-0006-legacy-procedures-migration.md.
ALTER TABLE "procedure" DROP CONSTRAINT "procedure_suspended_at_check";

ALTER TABLE "procedure" ADD CONSTRAINT "procedure_suspended_at_check" CHECK (
    (("status" = 'SUSPENDED') = ("suspendedAt" IS NOT NULL))
    OR ("isMigrated" AND "status" = 'SUSPENDED')
);
