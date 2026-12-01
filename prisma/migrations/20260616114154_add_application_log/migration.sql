-- CreateEnum
CREATE TYPE "ApplicationLogModuleType" AS ENUM ('User');

-- CreateEnum
CREATE TYPE "ApplicationLogOperationType" AS ENUM ('LogIn', 'LogOut');

-- CreateTable
CREATE TABLE "application_log_entry" (
    "id" UUID NOT NULL,
    "moduleType" "ApplicationLogModuleType" NOT NULL,
    "operationType" "ApplicationLogOperationType" NOT NULL,
    "createdByUserId" UUID NOT NULL,
    "context" JSONB,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_log_entry_pkey" PRIMARY KEY ("id")
);
