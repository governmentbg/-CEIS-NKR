-- AlterTable
ALTER TABLE "audit_entry" ALTER COLUMN "executedByUserId" DROP DEFAULT;

-- AlterTable
ALTER TABLE "concedent" ALTER COLUMN "createdByUserId" DROP DEFAULT,
ALTER COLUMN "updatedByUserId" DROP DEFAULT;

-- AlterTable
ALTER TABLE "document" ALTER COLUMN "createdByUserId" DROP DEFAULT,
ALTER COLUMN "updatedByUserId" DROP DEFAULT;

-- AlterTable
ALTER TABLE "employee" ALTER COLUMN "createdByUserId" DROP DEFAULT,
ALTER COLUMN "updatedByUserId" DROP DEFAULT;

-- AlterTable
ALTER TABLE "invitation" ALTER COLUMN "createdByUserId" DROP DEFAULT,
ALTER COLUMN "updatedByUserId" DROP DEFAULT;

-- AlterTable
ALTER TABLE "organization" ALTER COLUMN "createdByUserId" DROP DEFAULT,
ALTER COLUMN "updatedByUserId" DROP DEFAULT;
