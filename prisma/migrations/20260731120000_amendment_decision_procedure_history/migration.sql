-- Apply-back moves an amendment's signed decision onto the original procedure
-- instead of deleting it, so the original keeps the signed decision as permanent
-- history and accumulates one decision per applied amendment. The
-- one-decision-per-procedure unique is therefore replaced by a plain index plus a
-- partial unique index that still bounds the decision being prepared: at most one
-- unsigned decision per procedure (an applied decision is always SIGNED). Prisma
-- cannot express a WHERE-filtered unique in the schema, so it is created manually
-- here. See docs/adr/0002-procedure-amendments.md.
DROP INDEX "amendment_decision_procedureId_key";

CREATE INDEX "amendment_decision_procedureId_idx" ON "amendment_decision"("procedureId");

CREATE UNIQUE INDEX "amendment_decision_unsigned_procedure_key"
    ON "amendment_decision" ("procedureId")
    WHERE "status" <> 'SIGNED';
