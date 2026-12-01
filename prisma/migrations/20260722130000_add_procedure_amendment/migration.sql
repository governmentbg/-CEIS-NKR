-- An amendment is an isolated, editable copy of a published procedure, stored in
-- the same table and discriminated by this self-reference to the original it
-- amends. NULL for real (non-amendment) procedures. The UNIQUE index enforces
-- at most one amendment per original: Postgres allows many NULLs, so real
-- procedures never collide while each original id can appear at most once — the
-- one-amendment-per-procedure rule guaranteed in the database with no
-- hand-written partial index. ON DELETE CASCADE keeps an amendment from
-- outliving the original it copies.
ALTER TABLE "procedure" ADD COLUMN "amendmentOfProcedureId" UUID;

CREATE UNIQUE INDEX "procedure_amendmentOfProcedureId_key" ON "procedure"("amendmentOfProcedureId");

ALTER TABLE "procedure" ADD CONSTRAINT "procedure_amendmentOfProcedureId_fkey"
    FOREIGN KEY ("amendmentOfProcedureId")
    REFERENCES "procedure"("id")
    ON DELETE CASCADE
    ON UPDATE CASCADE;
