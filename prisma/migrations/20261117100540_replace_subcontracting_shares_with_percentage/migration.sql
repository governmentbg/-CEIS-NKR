/*
  Warnings:

  - You are about to drop the `concession_subcontracting_contract_share` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `concession_subcontracting_share` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "concession_subcontracting_contract_share" DROP CONSTRAINT "concession_subcontracting_contract_share_contractId_fkey";

-- DropForeignKey
ALTER TABLE "concession_subcontracting_contract_share" DROP CONSTRAINT "concession_subcontracting_contract_share_shareId_fkey";

-- DropForeignKey
ALTER TABLE "concession_subcontracting_share" DROP CONSTRAINT "concession_subcontracting_share_concessionSubcontractingId_fkey";

-- AlterTable
ALTER TABLE "concession_subcontracting" ADD COLUMN     "subcontractedSharePercentage" DECIMAL(5,2);

-- AlterTable
ALTER TABLE "concession_subcontracting_contract" ADD COLUMN     "termInMonths" INTEGER;

-- DropTable
DROP TABLE "concession_subcontracting_contract_share";

-- DropTable
DROP TABLE "concession_subcontracting_share";

-- Backfill: "term" was free text. Take its first whole number as the months,
-- clamped to the 1..420 range the domain enforces, and fall back to 1 when it
-- holds no number. No production data exists for this feature yet.
UPDATE "concession_subcontracting_contract"
SET "termInMonths" = COALESCE(
    LEAST(
        GREATEST(
            (substring("term" FROM '[0-9]+'))::numeric,
            1
        ),
        420
    )::integer,
    1
)
WHERE "termInMonths" IS NULL;

DO $$
DECLARE
    "missingTermCount" integer;
BEGIN
    SELECT count(*) INTO "missingTermCount"
    FROM "concession_subcontracting_contract"
    WHERE "termInMonths" IS NULL;

    IF "missingTermCount" > 0 THEN
        RAISE EXCEPTION
            'Backfill incomplete: % subcontracting contract(s) still have no termInMonths.',
            "missingTermCount";
    END IF;
END $$;
