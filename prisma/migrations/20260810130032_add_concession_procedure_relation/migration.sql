-- AddForeignKey
ALTER TABLE "concession" ADD CONSTRAINT "concession_procedureId_fkey" FOREIGN KEY ("procedureId") REFERENCES "procedure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
