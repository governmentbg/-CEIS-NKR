CREATE TYPE "OpeningDecisionAnnouncementType" AS ENUM ('CN_CAR', 'PRIOR_INFO', 'NATIONAL');

CREATE TABLE "opening_decision" (
    "id"                                   UUID NOT NULL,
    "procedureId"                          UUID NOT NULL,
    "isForProcedureAboveEuropeanThreshold" BOOLEAN NOT NULL,
    "announcementType"                     "OpeningDecisionAnnouncementType",
    "additionalLegalBasis"                 TEXT,
    "hasEntryConditions"                   BOOLEAN,
    "entryConditions"                      JSONB,
    "additionalOperativeClauses"           TEXT[] NOT NULL DEFAULT '{}',
    "approvalActRef"                       TEXT,
    "approvalActAuthority"                 TEXT,
    "approvalActNumber"                    TEXT,
    "approvalActDate"                      TIMESTAMPTZ(3),
    "signatoryName"                        TEXT,
    "createdAt"                            TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId"                      UUID NOT NULL,
    "updatedAt"                            TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId"                      UUID NOT NULL,

    CONSTRAINT "opening_decision_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "opening_decision_procedureId_key" ON "opening_decision"("procedureId");

ALTER TABLE "opening_decision" ADD CONSTRAINT "opening_decision_procedureId_fkey"
    FOREIGN KEY ("procedureId")
    REFERENCES "procedure"("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;
