-- CreateEnum
CREATE TYPE "ConcessionModificationGround" AS ENUM ('ADDITIONAL_WORKS_SERVICES', 'UNFORESEEN_CIRCUMSTANCES', 'REVIEW_CLAUSE', 'NON_SUBSTANTIAL', 'DE_MINIMIS', 'CONCESSIONAIRE_REPLACEMENT');

-- AlterTable
ALTER TABLE "concession" ADD COLUMN     "amendmentModificationGround" "ConcessionModificationGround";


-- The modification ground is set only where it routes something: on an
-- amendment of a ЗК concession above the European threshold, which is the one
-- case whose publication form depends on it. Stating it here is what makes "the
-- ground is asked only for ЗК above the threshold" a fact about the schema
-- rather than a habit of one component.
-- Prisma cannot express a CHECK in the schema.
ALTER TABLE "concession" ADD CONSTRAINT "concession_amendment_modification_ground_check" CHECK (
    "amendmentModificationGround" IS NULL
    OR ("amendmentOfConcessionId" IS NOT NULL
        AND "law" = 'ZK'
        AND "isAboveEuropeanThreshold")
);
