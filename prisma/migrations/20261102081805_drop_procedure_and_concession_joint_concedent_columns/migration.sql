/*
  Warnings:

  - You are about to drop the column `jointConcedentOrganizationId` on the `concession` table. All the data in the column will be lost.
  - You are about to drop the column `jointConcedentOrganizationId` on the `procedure` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "concession" DROP CONSTRAINT "concession_jointConcedentOrganizationId_fkey";

-- DropForeignKey
ALTER TABLE "procedure" DROP CONSTRAINT "procedure_jointConcedentOrganizationId_fkey";

-- DropIndex
DROP INDEX "concession_jointConcedentOrganizationId_idx";

-- DropIndex
DROP INDEX "procedure_jointConcedentOrganizationId_idx";

-- AlterTable
ALTER TABLE "concession" DROP COLUMN "jointConcedentOrganizationId";

-- AlterTable
ALTER TABLE "procedure" DROP COLUMN "jointConcedentOrganizationId";
