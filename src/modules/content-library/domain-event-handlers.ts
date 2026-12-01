import { fileManagementDomainEventHandlers } from "./features/file-management";

export const contentLibraryDomainEventHandlers = [
    ...fileManagementDomainEventHandlers,
] as const;
