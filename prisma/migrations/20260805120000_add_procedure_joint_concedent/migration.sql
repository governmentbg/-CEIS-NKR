-- AlterTable
ALTER TABLE "procedure" ADD COLUMN "jointConcedentOrganizationId" UUID;

-- CreateIndex
CREATE INDEX "procedure_jointConcedentOrganizationId_idx" ON "procedure"("jointConcedentOrganizationId");

-- AddForeignKey
ALTER TABLE "procedure" ADD CONSTRAINT "procedure_jointConcedentOrganizationId_fkey" FOREIGN KEY ("jointConcedentOrganizationId") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
