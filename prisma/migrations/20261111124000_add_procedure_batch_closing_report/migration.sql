-- CreateEnum
CREATE TYPE "ProcedureBatchClosingReportStatus" AS ENUM ('DRAFT', 'SUBMITTED');

-- CreateEnum
CREATE TYPE "ClosingReportParticipationForm" AS ENUM ('INDEPENDENT', 'ASSOCIATION');

-- CreateEnum
CREATE TYPE "ClosingReportPreliminaryExecution" AS ENUM ('ALLOWED', 'NOT_ALLOWED', 'NOT_REQUESTED');

-- AlterEnum
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'SaveProcedureBatchClosingReport';

-- CreateTable
CREATE TABLE "procedure_batch_closing_report" (
    "id" UUID NOT NULL,
    "batchId" UUID NOT NULL,
    "status" "ProcedureBatchClosingReportStatus" NOT NULL DEFAULT 'DRAFT',
    "applicationsAndOffersDeadline" DATE,
    "applicationsDeadline" DATE,
    "preliminaryOffersDeadline" DATE,
    "applicationsAndPreliminaryOffersDeadline" DATE,
    "finalOffersDeadline" DATE,
    "otherProcedureDeadlines" TEXT,
    "concessionPaymentCriterion" BOOLEAN,
    "concessionDurationCriterion" BOOLEAN,
    "otherAwardCriteria" TEXT[],
    "applicationsAndOffersCount" INTEGER,
    "smeParticipantsCount" INTEGER,
    "excludedArt99Count" INTEGER,
    "notEvaluatedArt102Count" INTEGER,
    "applicantsCount" INTEGER,
    "excludedArt106Count" INTEGER,
    "preliminaryOffersCount" INTEGER,
    "excludedArt109Count" INTEGER,
    "applicationsAndPreliminaryOffersCount" INTEGER,
    "excludedArt112Count" INTEGER,
    "finalOffersCount" INTEGER,
    "excludedParticipantsCount" INTEGER,
    "rankedParticipants" JSONB,
    "hasAppeals" BOOLEAN,
    "openingDecisionAppeal" JSONB,
    "awardDecisionAppeal" JSONB,
    "otherActionAppeal" JSONB,
    "commissionDecisionAppeal" JSONB,
    "awardDecisionPreliminaryExecution" "ClosingReportPreliminaryExecution",
    "wasSuspended" BOOLEAN,
    "suspensionGrounds" TEXT[],
    "terminationDecisionPreliminaryExecution" "ClosingReportPreliminaryExecution",
    "concessionaireName" TEXT,
    "concessionaireEik" TEXT,
    "concessionaireOtherRegistration" TEXT,
    "concessionaireNationality" TEXT,
    "concessionaireParticipationForm" "ClosingReportParticipationForm",
    "concessionaireIsSme" BOOLEAN,
    "concessionDurationMonths" INTEGER,
    "hasTermExtensions" BOOLEAN,
    "termExtensionMonths" INTEGER,
    "additionalInformation" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "procedure_batch_closing_report_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "procedure_batch_closing_report_batchId_key" ON "procedure_batch_closing_report"("batchId");

-- AddForeignKey
ALTER TABLE "procedure_batch_closing_report" ADD CONSTRAINT "procedure_batch_closing_report_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "procedure_batch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
