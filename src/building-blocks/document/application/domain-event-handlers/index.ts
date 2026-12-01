import type { DomainEventHandler } from "../../../application/domain-events";
import { DocumentDeletedDeleteBlob } from "./document-deleted-delete-blob";

export const documentDomainEventHandlers = [
    DocumentDeletedDeleteBlob,
] satisfies readonly DomainEventHandler[];
