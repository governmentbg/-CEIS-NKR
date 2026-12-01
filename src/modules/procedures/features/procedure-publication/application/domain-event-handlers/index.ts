import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import { ConcedentUpdatedSyncPublicationForms as concedentUpdatedSyncPublicationForms } from "./concedent-updated-sync-publication-forms";
import { PublicationFormFailedReturnProcedureToDraft as publicationFormFailedReturnProcedureToDraft } from "./publication-form-failed-return-procedure-to-draft";
import { PublicationFormPublishedApplyProcedureAmendment as publicationFormPublishedApplyProcedureAmendment } from "./publication-form-published-apply-procedure-amendment";
import { PublicationFormPublishedOpenProcedureSubmission as publicationFormPublishedOpenProcedureSubmission } from "./publication-form-published-open-procedure-submission";
import { PublicationFormPublishedStoreNoticeDocument as publicationFormPublishedStoreNoticeDocument } from "./publication-form-published-store-notice-document";
import { PublicationFormStatusChangedSyncProcedurePublication as publicationFormStatusChangedSyncProcedurePublication } from "./publication-form-status-changed-sync-procedure-publication";
import { PublicationFormSubmittedSubmitToTed as publicationFormSubmittedSubmitToTed } from "./publication-form-submitted-submit-to-ted";

export const procedurePublicationDomainEventHandlers = [
    concedentUpdatedSyncPublicationForms,
    publicationFormStatusChangedSyncProcedurePublication,
    publicationFormPublishedOpenProcedureSubmission,
    publicationFormPublishedApplyProcedureAmendment,
    publicationFormPublishedStoreNoticeDocument,
    publicationFormFailedReturnProcedureToDraft,
    publicationFormSubmittedSubmitToTed,
] satisfies readonly DomainEventHandler[];
