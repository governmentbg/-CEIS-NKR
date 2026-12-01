-- AlterEnum
ALTER TYPE "ConcessionStatus" ADD VALUE 'DELETED';

-- AlterEnum
ALTER TYPE "ProcedureStatus" ADD VALUE 'DELETED';

-- AlterTable
ALTER TABLE "concession" ADD COLUMN     "deletedAt" TIMESTAMPTZ(3);

-- AlterTable
ALTER TABLE "procedure" ADD COLUMN     "deletedAt" TIMESTAMPTZ(3);

-- Ties the soft-delete timestamp to the status that sets it, in both
-- directions, mirroring procedure_finished_at_check above. No backfill is
-- needed: DELETED is a brand-new value, so every existing row already
-- satisfies this both ways. Prisma cannot express a CHECK, so this is written
-- by hand.
ALTER TABLE "concession" ADD CONSTRAINT "concession_deleted_at_check"
    CHECK (("status" = 'DELETED') = ("deletedAt" IS NOT NULL));

ALTER TABLE "procedure" ADD CONSTRAINT "procedure_deleted_at_check"
    CHECK (("status" = 'DELETED') = ("deletedAt" IS NOT NULL));
