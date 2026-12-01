CREATE TYPE "AuditAction" AS ENUM ('INSERT', 'UPDATE', 'DELETE');

CREATE TABLE "audit_entry" (
  "id" UUID NOT NULL,
  "action" "AuditAction" NOT NULL,
  "entityName" TEXT NOT NULL,
  "entityId" TEXT NOT NULL,
  "changes" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "audit_entry_pkey" PRIMARY KEY ("id")
);
