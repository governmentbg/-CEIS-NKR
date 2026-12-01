-- READY_FOR_SIGN now means "the document for signature has been generated".
-- Amendment decisions that reached it only by having their data filled in must
-- drop back so they cannot be signed without generating that document first.
-- Runs in its own migration because PostgreSQL forbids using an enum value in
-- the same transaction that adds it.
UPDATE "amendment_decision" d
SET "status" = 'READY_FOR_DOWNLOAD'
WHERE d."status" = 'READY_FOR_SIGN'
  AND NOT EXISTS (
    SELECT 1
    FROM "amendment_decision_document" x
    WHERE x."amendmentDecisionId" = d."id"
      AND x."status" = 'ACTIVE'
  );
