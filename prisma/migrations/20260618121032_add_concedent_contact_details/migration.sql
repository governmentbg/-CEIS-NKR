
-- CreateEnum
CREATE TYPE "ConcedentContactDetailsType" AS ENUM ('concedent', 'service');

-- CreateTable
CREATE TABLE "concedent_contact_details" (
    "id" UUID NOT NULL,
    "concedentId" UUID NOT NULL,
    "type" "ConcedentContactDetailsType" NOT NULL,
    "districtId" TEXT,
    "municipalityId" TEXT,
    "settlementId" TEXT,
    "nutsCode" TEXT,
    "postCode" TEXT,
    "address" TEXT,
    "email" TEXT,
    "websiteUrl" TEXT,
    "phoneNumber" TEXT,
    "faxNumber" TEXT,
    "serviceName" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "concedent_contact_details_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "concedent_contact_details_concedentId_type_key" ON "concedent_contact_details"("concedentId", "type");

-- AddForeignKey
ALTER TABLE "concedent_contact_details" ADD CONSTRAINT "concedent_contact_details_concedentId_fkey" FOREIGN KEY ("concedentId") REFERENCES "concedent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill empty contact details for existing concedents: one row per type,
-- inheriting the audit owner from the parent concedent.
INSERT INTO "concedent_contact_details" ("id", "concedentId", "type", "createdByUserId", "updatedByUserId")
SELECT
    gen_random_uuid(),
    "concedent"."id",
    "type"::"ConcedentContactDetailsType",
    "concedent"."createdByUserId",
    "concedent"."updatedByUserId"
FROM "concedent"
CROSS JOIN (VALUES ('concedent'), ('service')) AS "types"("type");
