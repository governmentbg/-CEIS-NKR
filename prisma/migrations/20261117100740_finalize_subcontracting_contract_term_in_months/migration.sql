/*
  Warnings:

  - You are about to drop the column `term` on the `concession_subcontracting_contract` table. All the data in the column will be lost.
  - Made the column `termInMonths` on table `concession_subcontracting_contract` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "concession_subcontracting_contract" DROP COLUMN "term",
ALTER COLUMN "termInMonths" SET NOT NULL;
