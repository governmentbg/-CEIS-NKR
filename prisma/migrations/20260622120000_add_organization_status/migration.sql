-- CreateEnum
CREATE TYPE "OrganizationStatus" AS ENUM ('active', 'blocked');

-- AlterTable
ALTER TABLE "organization" ADD COLUMN     "status" "OrganizationStatus" NOT NULL DEFAULT 'active';
