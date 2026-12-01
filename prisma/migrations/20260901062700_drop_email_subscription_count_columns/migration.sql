/*
  Warnings:

  - You are about to drop the column `failedEmailCount` on the `subscription_digest_run` table. All the data in the column will be lost.
  - You are about to drop the column `sentEmailCount` on the `subscription_digest_run` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "subscription_digest_run" DROP COLUMN "failedEmailCount",
DROP COLUMN "sentEmailCount";
