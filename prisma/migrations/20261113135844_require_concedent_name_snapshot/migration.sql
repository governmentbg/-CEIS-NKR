/*
  Warnings:

  - Made the column `concedentName` on table `concession` required. This step will fail if there are existing NULL values in that column.
  - Made the column `concedentName` on table `concession_joint_concedent` required. This step will fail if there are existing NULL values in that column.
  - Made the column `concedentName` on table `procedure` required. This step will fail if there are existing NULL values in that column.
  - Made the column `concedentName` on table `procedure_joint_concedent` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "concession" ALTER COLUMN "concedentName" SET NOT NULL;

-- AlterTable
ALTER TABLE "concession_joint_concedent" ALTER COLUMN "concedentName" SET NOT NULL;

-- AlterTable
ALTER TABLE "procedure" ALTER COLUMN "concedentName" SET NOT NULL;

-- AlterTable
ALTER TABLE "procedure_joint_concedent" ALTER COLUMN "concedentName" SET NOT NULL;
