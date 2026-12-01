-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ConcessionDocumentType" ADD VALUE 'TERMINATION_ACT';
ALTER TYPE "ConcessionDocumentType" ADD VALUE 'HANDOVER_PROTOCOL';
ALTER TYPE "ConcessionDocumentType" ADD VALUE 'TERMINATION_OTHER';

-- AlterTable
ALTER TABLE "concession" ADD COLUMN     "terminatedOn" DATE;

-- Ties the termination date to the terminal status in both directions, closing
-- the gap a nullable column leaves: a bug that terminates without dating, or
-- dates without terminating, fails the write rather than passing unnoticed.
-- Prisma cannot express a CHECK in the schema.
ALTER TABLE "concession" ADD CONSTRAINT "concession_terminated_on_check"
    CHECK (("status" = 'TERMINATED') = ("terminatedOn" IS NOT NULL));
