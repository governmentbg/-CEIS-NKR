import { prisma } from "@/building-blocks/infrastructure/database";

// Direct database reads for file-management integration assertions. Like the
// shared test-repository, these run outside any unit-of-work and use `prisma`
// directly (not getDatabaseClient()), reading the committed state left behind
// by the code under test.

export const fileManagementTestingRepository = {
    findById(folderId: string) {
        return prisma.folder.findUnique({ where: { id: folderId } });
    },
    findByParentFolderIdAndName(parentFolderId: string, name: string) {
        return prisma.folder.findFirst({ where: { parentFolderId, name } });
    },
    findFolderAccess(folderId: string, organizationId: string) {
        return prisma.folderAccess.findFirst({
            where: { folderId, organizationId },
        });
    },
    findConcedentRootFolders(concedentOrganizationId: string) {
        return prisma.concedentRootFolders.findUnique({
            where: { concedentOrganizationId },
            include: { folderEntries: true },
        });
    },
    findFileEntryByDocumentId(documentId: string) {
        return prisma.fileEntry.findFirst({ where: { documentId } });
    },
};
