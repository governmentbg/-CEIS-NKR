import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import {
    type ConcedentCreatedEvent,
    ConcedentCreatedEvent as ConcedentCreatedEventDefinition,
    getConcedentOrganizationNameAndType,
} from "@/modules/core/contract";
import {
    AnnualReportsFolderName,
    MunicipalActionPlansFolderName,
    MunicipalConcessionsRootFolderName,
    StateConcessionsRootFolderName,
} from "../../domain/concedent-folder-structure-names";
import { ConcedentRootFolders } from "../../domain/concedent-root-folders";
import { Folder } from "../../domain/folder";
import { FolderType } from "../../domain/folder-type";
import { concedentRootFoldersRepository } from "../../infrastructure/concedent-root-folders-repository";
import { folderRepository } from "../../infrastructure/folder-repository";

const rootFolderNameByConcedentType: Readonly<Record<ConcedentType, string>> = {
    [ConcedentType.State]: StateConcessionsRootFolderName,
    [ConcedentType.Municipal]: MunicipalConcessionsRootFolderName,
};

function buildSystemFolder(
    label: string,
    name: string,
    parentFolderId: string,
    organizationId: string,
): Folder {
    const result = Folder.create({
        name,
        parentFolderId,
        type: FolderType.system,
        organizationId,
    });
    if (!result.isSuccess) {
        throw new Error(
            `Failed to build ${label} for ${organizationId}: ${result.error.messageKeyword}`,
        );
    }

    return result.value;
}

export const ConcedentCreatedCreateFolderStructure = {
    eventType: ConcedentCreatedEventDefinition.type,
    name: "content-library.file-management.concedent-created-create-folder-structure",
    async handle(event: ConcedentCreatedEvent): Promise<void> {
        const { organizationId } = event.payload;

        const concedent =
            await getConcedentOrganizationNameAndType(organizationId);
        if (!concedent) {
            throw new Error(
                `No concedent found for organization ${organizationId}; cannot create folder structure.`,
            );
        }
        const { organizationName, concedentType } = concedent;

        const rootFolderName = rootFolderNameByConcedentType[concedentType];

        const rootFolder =
            await folderRepository.findSystemRootFolderByName(rootFolderName);
        if (!rootFolder) {
            throw new Error(
                `Root folder "${rootFolderName}" was not found; it must be seeded before concedents of this type can be created.`,
            );
        }

        const organizationFolder = buildSystemFolder(
            "organization folder",
            organizationName,
            rootFolder.id,
            organizationId,
        );
        await folderRepository.create(organizationFolder);

        await folderRepository.create(
            buildSystemFolder(
                "annual reports folder",
                AnnualReportsFolderName,
                organizationFolder.id,
                organizationId,
            ),
        );

        if (concedentType === ConcedentType.Municipal) {
            await folderRepository.create(
                buildSystemFolder(
                    "municipal action plans folder",
                    MunicipalActionPlansFolderName,
                    organizationFolder.id,
                    organizationId,
                ),
            );
        }

        const concedentRootFoldersResult = ConcedentRootFolders.create({
            concedentOrganizationId: organizationId,
            folderIds: [organizationFolder.id],
        });
        if (!concedentRootFoldersResult.isSuccess) {
            throw new Error(
                `Failed to register root folder for concedent organization ${organizationId}: ${concedentRootFoldersResult.error.messageKeyword}`,
            );
        }
        await concedentRootFoldersRepository.create(
            concedentRootFoldersResult.value,
        );
    },
} satisfies DomainEventHandler<ConcedentCreatedEvent>;
