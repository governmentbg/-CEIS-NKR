-- DropForeignKey
ALTER TABLE "folder_access" DROP CONSTRAINT "folder_access_organizationId_fkey";

-- AddForeignKey
ALTER TABLE "folder_access" ADD CONSTRAINT "folder_access_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
