/*
  Warnings:

  - You are about to drop the column `logoDocumentId` on the `organization` table. All the data in the column will be lost.
  - You are about to drop the column `logoImageUrl` on the `organization` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "organization" DROP CONSTRAINT "organization_logoDocumentId_fkey";

-- DropIndex
DROP INDEX "organization_logoDocumentId_idx";

-- AlterTable
ALTER TABLE "organization" DROP COLUMN "logoDocumentId",
DROP COLUMN "logoImageUrl";
