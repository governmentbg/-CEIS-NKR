-- Replace the (procedureId, formKey) unique with a partial unique index that
-- bounds only the concession notice: at most one CONCESSION_NOTICE per procedure,
-- while corrigenda stay unbounded so a procedure's history can hold the notice
-- plus every corrigendum that amended it (they share formKey ted:cn-19, which the
-- old compound unique forbade). Prisma cannot express a WHERE-filtered unique in
-- the schema, so it is created manually here. See
-- docs/adr/0002-procedure-amendments.md.
DROP INDEX "procedure_publication_procedureId_formKey_key";

CREATE INDEX "procedure_publication_procedureId_idx" ON "procedure_publication"("procedureId");

CREATE UNIQUE INDEX "procedure_publication_concession_notice_key"
    ON "procedure_publication" ("procedureId")
    WHERE "kind" = 'CONCESSION_NOTICE';
