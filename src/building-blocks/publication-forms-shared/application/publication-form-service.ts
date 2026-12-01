import "server-only";

import type { Result } from "../../domain/result";
import {
    type ConcedentOrganizationSeedData,
    type PublicationFormAnswers,
    type PublicationFormBindingResolver,
    type PublicationFormPdfExport,
    type PublicationFormSchema,
    PublicationFormStatus,
    type PublicationFormStatusChangedEvent,
    type PublicationFormValidationReport,
    type PublicationFormVisualModel,
} from "../domain";
import { publicationFormReadOnlyRepository } from "../infrastructure/publication-form-read-only-repository";
import { syncConcedentOrganization } from "./bindings/sync-concedent-organization";
import { syncFormBindings } from "./bindings/sync-form-bindings";
import { getFormSchema } from "./catalog/get-form-schema";
import { listForms } from "./catalog/list-forms";
import { supportsCorrigendum } from "./catalog/supports-corrigendum";
import {
    type CreateCorrigendumFormInput,
    createCorrigendumForm,
    type PreparedCorrigendumForm,
    prepareCorrigendumForm,
    prepareCorrigendumFormWithoutPredecessor,
} from "./editing/create-corrigendum-form";
import { type CreateFormInput, createForm } from "./editing/create-form";
import { deleteForm } from "./editing/delete-form";
import {
    getFormForEditing,
    type PublicationFormForEditing,
} from "./editing/get-form-for-filling";
import {
    getFirstSectionId,
    getFormOutline,
    type PublicationFormOutline,
} from "./editing/get-form-outline";
import { getFormPreview } from "./editing/get-form-preview";
import { lockForm } from "./editing/lock-form";
import { saveDraft } from "./editing/save-draft";
import {
    type ExportPublicationFormPdfInput,
    exportPublicationFormPdf,
} from "./export/export-publication-form-pdf";
import {
    type PublicationFormSnapshot,
    type ResolvePublicationFormSnapshotInput,
    resolvePublicationFormSnapshot,
} from "./export/render-publication-form-snapshot";
import {
    getCorrectionBaselineFormAnswers,
    getPublishedFormAnswers,
    type PublishedPublicationFormAnswers,
    resolveCurrentFormAnswers,
} from "./export/resolve-form-answers";
import { getProviderForFormKey } from "./providers/provider-registry";
import type {
    AwaitsPublicationConfirmationOptions,
    PublicationFormCatalogEntry,
} from "./providers/publication-form-provider";
import {
    type CheckPendingPublicationsSummary,
    checkPendingPublications,
} from "./publication/check-pending-publications";
import {
    type ConfirmPublicationOptions,
    confirmPublication,
    withdrawPublication,
} from "./publication/confirm-publication";
import { getMigratedFormReference } from "./publication/get-migrated-form-reference";
import {
    getPublishedNoticeReference,
    type PublishedNoticeReference,
} from "./publication/get-published-notice-reference";
import {
    type ProcessSubmissionOptions,
    type ProcessSubmissionOutcome,
    processSubmission,
} from "./submission/process-submission";
import {
    type SubmitDraftOptions,
    type SubmitDraftOutcome,
    submitDraft,
} from "./submission/submit-draft";
import { validateDraft } from "./submission/validate-draft";

export const publicationFormService = {
    listForms(): Promise<PublicationFormCatalogEntry[]> {
        return listForms();
    },

    getFormSchema(
        formKey: string,
        version: string,
    ): Promise<PublicationFormSchema> {
        return getFormSchema(formKey, version);
    },

    getFormForEditing(
        publicationFormId: string,
        resolver?: PublicationFormBindingResolver,
    ): Promise<Result<PublicationFormForEditing>> {
        return getFormForEditing(publicationFormId, resolver);
    },

    getFormOutline(
        publicationFormId: string,
    ): Promise<Result<PublicationFormOutline>> {
        return getFormOutline(publicationFormId);
    },

    getFirstSectionId(publicationFormId: string): Promise<string | null> {
        return getFirstSectionId(publicationFormId);
    },

    // The status an owner mirroring this form records for a status-changed
    // event, or null when the event changes nothing. The queue hands out a
    // batch of events in no guaranteed order, so an event may be older than the
    // status the owner already mirrors: the form's current status is mirrored
    // instead, and Published is left to the event that carries its moment. The
    // owner locks its own row first, so a hand-over writing that row in
    // parallel either commits before this reads the form or waits for it.
    async resolveStatusToMirror(
        event: PublicationFormStatusChangedEvent,
    ): Promise<{
        readonly status: PublicationFormStatus;
        readonly publishedAt: Date | undefined;
    } | null> {
        const { publicationFormId, publishedAt } = event.payload;
        const status =
            await publicationFormReadOnlyRepository.findStatusById(
                publicationFormId,
            );

        if (
            status === null ||
            (status === PublicationFormStatus.Published && !publishedAt)
        ) {
            return null;
        }

        return {
            status,
            publishedAt: publishedAt ? new Date(publishedAt) : undefined,
        };
    },

    getFormPreview(
        formKey: string,
        version: string,
        resolver?: PublicationFormBindingResolver,
    ): Promise<Result<PublicationFormVisualModel>> {
        return getFormPreview(formKey, version, resolver);
    },

    createForm(input: CreateFormInput): Promise<Result<{ formId: string }>> {
        return createForm(input);
    },

    prepareCorrigendumForm(
        input: CreateCorrigendumFormInput,
    ): Promise<Result<PreparedCorrigendumForm>> {
        return prepareCorrigendumForm(input);
    },

    prepareCorrigendumFormWithoutPredecessor(input: {
        readonly formKey: string;
        readonly corrigendum: {
            readonly changedNoticeVersionIdentifier: string;
        };
    }): PreparedCorrigendumForm {
        return prepareCorrigendumFormWithoutPredecessor(input);
    },

    createCorrigendumForm(
        prepared: PreparedCorrigendumForm,
    ): Promise<Result<{ formId: string; formKey: string }>> {
        return createCorrigendumForm(prepared);
    },

    supportsCorrigendum(formKey: string): boolean {
        return supportsCorrigendum(formKey);
    },

    deleteForm(publicationFormId: string): Promise<void> {
        return deleteForm(publicationFormId);
    },

    lockForm(publicationFormId: string): Promise<void> {
        return lockForm(publicationFormId);
    },

    saveDraft(
        publicationFormId: string,
        answers: PublicationFormAnswers,
        resolver?: PublicationFormBindingResolver,
    ): Promise<Result> {
        return saveDraft(publicationFormId, answers, resolver);
    },

    syncBoundValues(
        publicationFormId: string,
        resolver: PublicationFormBindingResolver,
    ): Promise<Result> {
        return syncFormBindings(publicationFormId, resolver);
    },

    syncConcedentOrganization(
        publicationFormId: string,
        organization: ConcedentOrganizationSeedData,
    ): Promise<Result> {
        return syncConcedentOrganization(publicationFormId, organization);
    },

    validateDraft(
        publicationFormId: string,
        resolver?: PublicationFormBindingResolver,
    ): Promise<Result<PublicationFormValidationReport>> {
        return validateDraft(publicationFormId, resolver);
    },

    submitDraft(
        publicationFormId: string,
        noticeAuthorEmail: string,
        resolver?: PublicationFormBindingResolver,
        options?: SubmitDraftOptions,
    ): Promise<Result<SubmitDraftOutcome>> {
        return submitDraft(
            publicationFormId,
            noticeAuthorEmail,
            resolver,
            options,
        );
    },

    processSubmission(
        submissionId: string,
        options?: ProcessSubmissionOptions,
    ): Promise<Result<ProcessSubmissionOutcome>> {
        return processSubmission(submissionId, options);
    },

    checkPendingPublications(
        publicationFormIds?: readonly string[],
    ): Promise<CheckPendingPublicationsSummary> {
        return checkPendingPublications(publicationFormIds);
    },

    confirmPublication(
        publicationFormId: string,
        options?: ConfirmPublicationOptions,
    ): Promise<Result> {
        return confirmPublication(publicationFormId, options);
    },

    withdrawPublication(publicationFormId: string): Promise<Result> {
        return withdrawPublication(publicationFormId);
    },

    // Whether the form is published by an external counterparty whose answer
    // arrives later — TED — rather than at submit or by an officer. The provider
    // registry is private to this building block, so an owner that has to know
    // asks here (docs/adr/0023-zk-annex4-exception-concessions.md).
    hasExternalPublisher(formKey: string): boolean {
        return (
            getProviderForFormKey(formKey)?.checkPublicationStatus !== undefined
        );
    },

    awaitsPublicationConfirmation(
        formKey: string,
        options?: AwaitsPublicationConfirmationOptions,
    ): boolean {
        return (
            getProviderForFormKey(formKey)?.awaitsPublicationConfirmation?.(
                formKey,
                options,
            ) ?? false
        );
    },

    getPublishedNoticeReference(
        publicationFormId: string,
    ): Promise<PublishedNoticeReference | null> {
        return getPublishedNoticeReference(publicationFormId);
    },

    getMigratedFormReference(
        publicationFormId: string,
    ): Promise<string | null> {
        return getMigratedFormReference(publicationFormId);
    },

    exportPdf(
        input: ExportPublicationFormPdfInput,
    ): Promise<Result<PublicationFormPdfExport>> {
        return exportPublicationFormPdf(input);
    },

    resolveSnapshot(
        input: ResolvePublicationFormSnapshotInput,
    ): Promise<Result<PublicationFormSnapshot>> {
        return resolvePublicationFormSnapshot(input);
    },

    resolveCurrentAnswers(
        publicationFormId: string,
        resolver?: PublicationFormBindingResolver,
    ): Promise<PublicationFormAnswers | null> {
        return resolveCurrentFormAnswers(publicationFormId, resolver);
    },

    getPublishedAnswers(
        publicationFormId: string,
    ): Promise<PublishedPublicationFormAnswers | null> {
        return getPublishedFormAnswers(publicationFormId);
    },

    getCorrectionBaselineAnswers(
        publicationFormId: string,
    ): Promise<PublicationFormAnswers | null> {
        return getCorrectionBaselineFormAnswers(publicationFormId);
    },
};
