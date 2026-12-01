-- CreateEnum
CREATE TYPE "SubscriptionFilterType" AS ENUM ('NEW_PROCEDURES', 'PROCEDURE_CHANGES');

-- CreateTable
CREATE TABLE "email_subscription" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "locale" "CultureType" NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "email_subscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription_filter" (
    "id" UUID NOT NULL,
    "emailSubscriptionId" UUID NOT NULL,
    "type" "SubscriptionFilterType" NOT NULL,
    "filter" JSONB NOT NULL,
    "canonicalFilterKey" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "subscription_filter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription_confirmation" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "locale" "CultureType" NOT NULL,
    "type" "SubscriptionFilterType" NOT NULL,
    "filter" JSONB NOT NULL,
    "canonicalFilterKey" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "ipAddress" VARCHAR(64),
    "sentAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "subscription_confirmation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription_digest_run" (
    "id" UUID NOT NULL,
    "startedAt" TIMESTAMPTZ(3) NOT NULL,
    "completedAt" TIMESTAMPTZ(3) NOT NULL,
    "matchedEmailCount" INTEGER NOT NULL,
    "sentEmailCount" INTEGER NOT NULL,
    "failedEmailCount" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "subscription_digest_run_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "email_subscription_email_key" ON "email_subscription"("email");

-- CreateIndex
CREATE INDEX "subscription_filter_type_idx" ON "subscription_filter"("type");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_filter_emailSubscriptionId_type_canonicalFilte_key" ON "subscription_filter"("emailSubscriptionId", "type", "canonicalFilterKey");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_confirmation_email_key" ON "subscription_confirmation"("email");

-- CreateIndex
CREATE INDEX "subscription_confirmation_ipAddress_sentAt_idx" ON "subscription_confirmation"("ipAddress", "sentAt");

-- CreateIndex
CREATE INDEX "subscription_digest_run_completedAt_idx" ON "subscription_digest_run"("completedAt");

-- AddForeignKey
ALTER TABLE "subscription_filter" ADD CONSTRAINT "subscription_filter_emailSubscriptionId_fkey" FOREIGN KEY ("emailSubscriptionId") REFERENCES "email_subscription"("id") ON DELETE CASCADE ON UPDATE CASCADE;
