-- AlterTable
ALTER TABLE "subscription_confirmation" ADD COLUMN     "lastSendFailed" BOOLEAN NOT NULL DEFAULT false;
