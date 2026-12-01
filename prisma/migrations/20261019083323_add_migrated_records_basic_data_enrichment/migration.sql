-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'MigratedProcedureBasicDataEnriched';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'MigratedConcessionBasicDataEnriched';

-- AlterTable
ALTER TABLE "concession" ADD COLUMN     "basicDataEnrichedAt" TIMESTAMPTZ(3),
ADD COLUMN     "legacyOjsNumber" TEXT;

-- AlterTable
ALTER TABLE "procedure" ADD COLUMN     "basicDataEnrichedAt" TIMESTAMPTZ(3),
ADD COLUMN     "legacyOjsNumber" TEXT;
