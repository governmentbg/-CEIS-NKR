/*
  Warnings:

  - You are about to drop the column `signedFromDocumentId` on the `amendment_decision` table. All the data in the column will be lost.
  - You are about to drop the column `signedFromDocumentId` on the `opening_decision` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "amendment_decision" DROP CONSTRAINT "amendment_decision_signedFromDocumentId_fkey";

-- DropForeignKey
ALTER TABLE "opening_decision" DROP CONSTRAINT "opening_decision_signedFromDocumentId_fkey";

-- AlterTable
ALTER TABLE "amendment_decision" DROP COLUMN "signedFromDocumentId";

-- AlterTable
ALTER TABLE "opening_decision" DROP COLUMN "signedFromDocumentId";
