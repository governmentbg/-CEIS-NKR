-- AlterTable
ALTER TABLE "user" ADD COLUMN     "createdByUserId" UUID,
ADD COLUMN     "updatedByUserId" UUID;
