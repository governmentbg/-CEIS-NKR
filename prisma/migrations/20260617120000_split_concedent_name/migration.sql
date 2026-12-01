ALTER TABLE "concedent"
  RENAME COLUMN "name" TO "organizationName";

ALTER TABLE "concedent"
  ADD COLUMN "concedentName" TEXT NOT NULL DEFAULT '';

UPDATE "concedent"
  SET "concedentName" = "organizationName";

ALTER TABLE "concedent"
  ALTER COLUMN "concedentName" DROP DEFAULT;
