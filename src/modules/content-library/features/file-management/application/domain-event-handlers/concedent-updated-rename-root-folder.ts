import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import {
    type ConcedentUpdatedEvent,
    ConcedentUpdatedEvent as ConcedentUpdatedEventDefinition,
    getConcedentOrganizationNameAndType,
} from "@/modules/core/contract";
import { concedentRootFoldersRepository } from "../../infrastructure/concedent-root-folders-repository";
import { folderRepository } from "../../infrastructure/folder-repository";

export const ConcedentUpdatedRenameRootFolder = {
    eventType: ConcedentUpdatedEventDefinition.type,
    name: "content-library.file-management.concedent-updated-rename-root-folder",
    async handle(event: ConcedentUpdatedEvent): Promise<void> {
        const { organizationId } = event.payload;

        const [concedent, rootFolders] = await Promise.all([
            getConcedentOrganizationNameAndType(organizationId),
            concedentRootFoldersRepository.findByConcedentOrganizationId(
                organizationId,
            ),
        ]);

        if (!concedent) {
            throw new Error(
                `No concedent found for organization ${organizationId}; cannot rename root folder.`,
            );
        }
        const { organizationName } = concedent;

        const rootFolderEntries = rootFolders?.entries;
        if (!rootFolderEntries || rootFolderEntries.length === 0) {
            throw new Error(
                `No root folder registered for concedent organization ${organizationId}; cannot rename.`,
            );
        }

        const folder = await folderRepository.findSystemFolderByIds(
            rootFolderEntries.map((e) => e.folderId),
        );
        if (!folder) {
            throw new Error(
                `Root folder for concedent organization ${organizationId} was not found.`,
            );
        }

        const renameResult = folder.rename(organizationName);
        if (!renameResult.isSuccess) {
            throw new Error(
                `Failed to rename root folder ${folder.id} for concedent organization ${organizationId}: ${renameResult.error.messageKeyword}`,
            );
        }

        await folderRepository.update(folder);
    },
} satisfies DomainEventHandler<ConcedentUpdatedEvent>;
