-- AlterTable
ALTER TABLE "procedure" ADD COLUMN "repeatOfProcedureId" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "procedure_repeatOfProcedureId_key" ON "procedure"("repeatOfProcedureId");

-- AddForeignKey
ALTER TABLE "procedure" ADD CONSTRAINT "procedure_repeatOfProcedureId_fkey" FOREIGN KEY ("repeatOfProcedureId") REFERENCES "procedure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
