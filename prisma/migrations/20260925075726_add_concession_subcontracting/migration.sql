-- CreateEnum
CREATE TYPE "ConcessionSubcontractingContractStatus" AS ENUM ('PENDING_EFFECTIVE', 'ACTIVE', 'ACTIVE_PENDING_TERMINATION', 'FULFILLED', 'EXPIRED', 'TERMINATED');

-- CreateTable
CREATE TABLE "concession_subcontracting" (
    "id" UUID NOT NULL,
    "concessionId" UUID NOT NULL,
    "conditionsOnSubcontracting" TEXT,
    "participantDeclaredSubcontractorsInApplication" BOOLEAN,
    "applicationSpecifiesNamedSubcontractors" BOOLEAN,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "concession_subcontracting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "concession_subcontracting_activity" (
    "id" UUID NOT NULL,
    "concessionSubcontractingId" UUID NOT NULL,
    "value" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "concession_subcontracting_activity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "concession_subcontracting_share" (
    "id" UUID NOT NULL,
    "concessionSubcontractingId" UUID NOT NULL,
    "value" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "concession_subcontracting_share_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "concession_subcontracting_contract" (
    "id" UUID NOT NULL,
    "concessionId" UUID NOT NULL,
    "status" "ConcessionSubcontractingContractStatus" NOT NULL,
    "contractNumber" TEXT NOT NULL,
    "signedDate" DATE NOT NULL,
    "providedToConcedentDate" DATE NOT NULL,
    "effectiveDate" DATE NOT NULL,
    "term" TEXT NOT NULL,
    "subcontractorName" TEXT NOT NULL,
    "subcontractorCountryCode" TEXT,
    "subcontractorRegister" TEXT,
    "subcontractorRegistrationNumber" TEXT,
    "subcontractorNamedInApplication" BOOLEAN,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "concession_subcontracting_contract_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "concession_subcontracting_contract_activity" (
    "id" UUID NOT NULL,
    "contractId" UUID NOT NULL,
    "activityId" UUID NOT NULL,

    CONSTRAINT "concession_subcontracting_contract_activity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "concession_subcontracting_contract_share" (
    "id" UUID NOT NULL,
    "contractId" UUID NOT NULL,
    "shareId" UUID NOT NULL,

    CONSTRAINT "concession_subcontracting_contract_share_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "concession_subcontracting_concessionId_key" ON "concession_subcontracting"("concessionId");

-- CreateIndex
CREATE INDEX "concession_subcontracting_activity_concessionSubcontracting_idx" ON "concession_subcontracting_activity"("concessionSubcontractingId");

-- CreateIndex
CREATE INDEX "concession_subcontracting_share_concessionSubcontractingId_idx" ON "concession_subcontracting_share"("concessionSubcontractingId");

-- CreateIndex
CREATE INDEX "concession_subcontracting_contract_concessionId_idx" ON "concession_subcontracting_contract"("concessionId");

-- CreateIndex
CREATE INDEX "concession_subcontracting_contract_activity_activityId_idx" ON "concession_subcontracting_contract_activity"("activityId");

-- CreateIndex
CREATE UNIQUE INDEX "concession_subcontracting_contract_activity_contractId_acti_key" ON "concession_subcontracting_contract_activity"("contractId", "activityId");

-- CreateIndex
CREATE INDEX "concession_subcontracting_contract_share_shareId_idx" ON "concession_subcontracting_contract_share"("shareId");

-- CreateIndex
CREATE UNIQUE INDEX "concession_subcontracting_contract_share_contractId_shareId_key" ON "concession_subcontracting_contract_share"("contractId", "shareId");

-- AddForeignKey
ALTER TABLE "concession_subcontracting" ADD CONSTRAINT "concession_subcontracting_concessionId_fkey" FOREIGN KEY ("concessionId") REFERENCES "concession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concession_subcontracting_activity" ADD CONSTRAINT "concession_subcontracting_activity_concessionSubcontractin_fkey" FOREIGN KEY ("concessionSubcontractingId") REFERENCES "concession_subcontracting"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concession_subcontracting_share" ADD CONSTRAINT "concession_subcontracting_share_concessionSubcontractingId_fkey" FOREIGN KEY ("concessionSubcontractingId") REFERENCES "concession_subcontracting"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concession_subcontracting_contract" ADD CONSTRAINT "concession_subcontracting_contract_concessionId_fkey" FOREIGN KEY ("concessionId") REFERENCES "concession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concession_subcontracting_contract_activity" ADD CONSTRAINT "concession_subcontracting_contract_activity_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "concession_subcontracting_contract"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concession_subcontracting_contract_activity" ADD CONSTRAINT "concession_subcontracting_contract_activity_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "concession_subcontracting_activity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concession_subcontracting_contract_share" ADD CONSTRAINT "concession_subcontracting_contract_share_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "concession_subcontracting_contract"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concession_subcontracting_contract_share" ADD CONSTRAINT "concession_subcontracting_contract_share_shareId_fkey" FOREIGN KEY ("shareId") REFERENCES "concession_subcontracting_share"("id") ON DELETE CASCADE ON UPDATE CASCADE;
