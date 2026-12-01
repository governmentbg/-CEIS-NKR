-- CreateEnum
CREATE TYPE "SystemPageType" AS ENUM ('accessibility_policy', 'privacy_policy', 'feedback');

-- AlterEnum
ALTER TYPE "ApplicationLogModuleType" ADD VALUE 'SystemPage';

-- AlterEnum
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'UpdateSystemPage';

-- CreateTable
CREATE TABLE "system_page" (
    "id" UUID NOT NULL,
    "type" "SystemPageType" NOT NULL,
    "htmlContent" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "system_page_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "system_page_type_key" ON "system_page"("type");
