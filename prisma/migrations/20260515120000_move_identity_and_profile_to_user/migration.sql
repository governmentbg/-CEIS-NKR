ALTER TABLE "user" RENAME COLUMN "name" TO "firstName";

ALTER TABLE "user"
  ALTER COLUMN "firstName" DROP NOT NULL,
  ADD COLUMN "lastName" TEXT,
  ADD COLUMN "uniqueIdentificationNumberHash" VARCHAR(64);

UPDATE "user"
SET "uniqueIdentificationNumberHash" = "user_identity"."uniqueIdentificationNumberHash"
FROM "user_identity"
WHERE "user"."id" = "user_identity"."userId";

UPDATE "user"
SET
  "firstName" = "user_profile"."firstName",
  "lastName" = "user_profile"."lastName"
FROM "user_profile"
WHERE "user"."id" = "user_profile"."userId"
  AND ("user_profile"."firstName" IS NOT NULL OR "user_profile"."lastName" IS NOT NULL);

CREATE UNIQUE INDEX "user_uniqueIdentificationNumberHash_key"
  ON "user"("uniqueIdentificationNumberHash");

DROP TABLE "user_profile";
DROP TABLE "user_identity";

DROP TYPE "ActivationStatus";
