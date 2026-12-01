DROP INDEX "concedent_organizationId_idx";

ALTER TABLE "concedent" ADD CONSTRAINT "concedent_organizationId_key" UNIQUE ("organizationId");
