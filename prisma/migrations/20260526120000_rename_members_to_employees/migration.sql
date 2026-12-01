ALTER TABLE "member" RENAME TO "employee";

ALTER TABLE "employee" RENAME CONSTRAINT "member_pkey" TO "employee_pkey";
ALTER TABLE "employee" RENAME CONSTRAINT "member_userId_fkey" TO "employee_userId_fkey";
ALTER TABLE "employee" RENAME CONSTRAINT "member_organizationId_fkey" TO "employee_organizationId_fkey";

ALTER INDEX "member_userId_organizationId_key" RENAME TO "employee_userId_organizationId_key";
ALTER INDEX "member_organizationId_idx" RENAME TO "employee_organizationId_idx";
