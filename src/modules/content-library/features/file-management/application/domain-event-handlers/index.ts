import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import { ConcedentCreatedCreateFolderStructure as concedentCreatedCreateFolderStructure } from "./concedent-created-create-folder-structure";
import { ConcedentUpdatedRenameRootFolder as concedentUpdatedRenameRootFolder } from "./concedent-updated-rename-root-folder";

export const fileManagementDomainEventHandlers = [
    concedentCreatedCreateFolderStructure,
    concedentUpdatedRenameRootFolder,
] satisfies readonly DomainEventHandler[];
