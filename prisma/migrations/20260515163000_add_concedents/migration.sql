CREATE TYPE "ConcedentType" AS ENUM ('state', 'municipal');

CREATE TABLE "concedent" (
  "id" UUID NOT NULL,
  "organizationId" UUID NOT NULL,
  "concedentType" "ConcedentType" NOT NULL,
  "name" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdByUserId" UUID NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000',
  "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedByUserId" UUID NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000',

  CONSTRAINT "concedent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "concedent_organizationId_idx" ON "concedent"("organizationId");

ALTER TABLE "concedent" ADD CONSTRAINT "concedent_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
