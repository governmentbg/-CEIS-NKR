import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import { ConcedentUpdatedSyncPublicationForms as concedentUpdatedSyncPublicationForms } from "./concedent-updated-sync-publication-forms";
import { PublicationFormFailedReturnConcessionToDraft as publicationFormFailedReturnConcessionToDraft } from "./publication-form-failed-return-concession-to-draft";
import { PublicationFormPublishedApplyConcessionAmendment as publicationFormPublishedApplyConcessionAmendment } from "./publication-form-published-apply-concession-amendment";
import { PublicationFormPublishedConfirmHeldCompanionForms as publicationFormPublishedConfirmHeldCompanionForms } from "./publication-form-published-confirm-held-companion-forms";
import { PublicationFormPublishedOpenConcession as publicationFormPublishedOpenConcession } from "./publication-form-published-open-concession";
import { PublicationFormPublishedStoreNoticeDocument as publicationFormPublishedStoreNoticeDocument } from "./publication-form-published-store-notice-document";
import { PublicationFormStatusChangedSyncConcessionPublication as publicationFormStatusChangedSyncConcessionPublication } from "./publication-form-status-changed-sync-concession-publication";
import { PublicationFormSubmittedSubmitToTed as publicationFormSubmittedSubmitToTed } from "./publication-form-submitted-submit-to-ted";

export const concessionPublicationDomainEventHandlers = [
    concedentUpdatedSyncPublicationForms,
    publicationFormStatusChangedSyncConcessionPublication,
    publicationFormPublishedOpenConcession,
    publicationFormPublishedApplyConcessionAmendment,
    publicationFormPublishedConfirmHeldCompanionForms,
    publicationFormFailedReturnConcessionToDraft,
    publicationFormSubmittedSubmitToTed,
    publicationFormPublishedStoreNoticeDocument,
] satisfies readonly DomainEventHandler[];
