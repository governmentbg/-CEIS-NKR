-- AlterTable
ALTER TABLE "organization" ADD COLUMN     "logo" TEXT;

-- AlterTable
ALTER TABLE "session" ADD COLUMN     "impersonatedBy" UUID;

-- AlterTable
ALTER TABLE "user" ADD COLUMN     "role" TEXT;
