import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import { PublicationFormPublishedStoreExecutionInfoDocument as publicationFormPublishedStoreExecutionInfoDocument } from "./publication-form-published-store-execution-info-document";
import { PublicationFormStatusChangedSyncConcessionExecutionInfo as publicationFormStatusChangedSyncConcessionExecutionInfo } from "./publication-form-status-changed-sync-concession-execution-info";
import { PublicationFormSubmittedProcessExecutionInfoSubmission as publicationFormSubmittedProcessExecutionInfoSubmission } from "./publication-form-submitted-process-execution-info-submission";

export const concessionExecutionInfoDomainEventHandlers = [
    publicationFormStatusChangedSyncConcessionExecutionInfo,
    publicationFormSubmittedProcessExecutionInfoSubmission,
    publicationFormPublishedStoreExecutionInfoDocument,
] satisfies readonly DomainEventHandler[];
