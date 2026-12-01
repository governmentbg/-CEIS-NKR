/*
  Warnings:

  - Made the column `type` on table `procedure_complaint_decision` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "procedure_complaint_decision" ALTER COLUMN "type" SET NOT NULL;
