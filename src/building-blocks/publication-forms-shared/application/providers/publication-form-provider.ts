import "server-only";

import type { ConcessionLaw } from "../../../domain/concession-law";
import type {
    ConcedentOrganizationSeedData,
    PublicationFormAnswerKey,
    PublicationFormAnswers,
    PublicationFormCorrigendumSeedData,
    PublicationFormFieldBinding,
    PublicationFormInitialAnswers,
    PublicationFormPageLayout,
    PublicationFormReadOnlyRelease,
    PublicationFormSchema,
    PublicationFormSeed,
    PublicationFormValidationReport,
} from "../../domain";
import type { PublicationFormKind } from "../../domain/publication-form-kind";

export interface PublicationFormValidationOptions {
    // What a resolver left to the author on this form although the definition
    // binds it, so rows are counted as the editor shows them.
    readonly readOnlyRelease?: PublicationFormReadOnlyRelease;
}

export interface PublicationFormCatalogEntry {
    readonly formKey: string;
    readonly kind: PublicationFormKind;
    readonly providerVersion: string;
    readonly title: string;
}

export interface SerializedOutput {
    readonly contentType: string;
    readonly content: string;
}

// The outcome of handing a serialized notice to the external publisher.
// `rejected` is a terminal business rejection (the publisher refused the
// notice), not a transport error — transport errors where the notice provably
// never reached the publisher are thrown instead. `unknown` means the hand-over
// failed after the notice may already have been received: retrying could
// publish a duplicate, so the caller must reconcile against the publisher
// instead of reopening the attempt.
export interface PublicationFormSubmissionReceipt {
    readonly outcome: "accepted" | "rejected" | "unknown";
    readonly externalId: string | null;
    readonly rawResponse: unknown;
}

// A point-in-time answer from the external publisher about a submitted
// notice's lifecycle. `pending` keeps the submission polled on the next run;
// `published`, `notPublished` and `validationFailed` are terminal — transport
// errors are thrown instead so the caller can retry later. `validationFailed`
// singles out a notice refused by the publisher's own validation, where the
// answers need fixing before another attempt can succeed.
export type PublicationFormPublicationStatus =
    | {
          readonly outcome: "published";
          readonly publicationNumber: string | null;
          readonly publishedAt: Date | null;
          readonly rawResponse: unknown;
      }
    | { readonly outcome: "pending"; readonly rawResponse: unknown }
    | { readonly outcome: "notPublished"; readonly rawResponse: unknown }
    | { readonly outcome: "validationFailed"; readonly rawResponse: unknown };

// What a provider needs about the instance, rather than the form key, to answer
// whether an officer confirms its publication. `concessionLaw` is the law of the
// concession a notice announces, for a form that serves several laws and is
// announced in Държавен вестник under only some of them; the publication form
// does not record it, so the owner states it.
export interface AwaitsPublicationConfirmationOptions {
    readonly isCorrigendum?: boolean;
    readonly concessionLaw?: ConcessionLaw;
}

export interface PublicationFormProvider {
    readonly kind: PublicationFormKind;
    readonly formKeyPrefix: string;
    listForms(): Promise<PublicationFormCatalogEntry[]>;
    compileSchema(
        formKey: string,
        version: string,
    ): Promise<PublicationFormSchema>;
    listBindings?(formKey: string): readonly PublicationFormFieldBinding[];
    // Nodes the editor locks wherever they appear, for values the app owns in
    // every instance of the node.
    listReadOnlyNodeIds?(formKey: string): readonly string[];
    // Answers the editor locks in the instance they belong to, leaving the same
    // node editable in a row the app does not fill.
    listReadOnlyNodeKeys?(formKey: string): readonly PublicationFormAnswerKey[];
    // An authored page layout, naming the left-menu pages and which sections
    // render as tabs. Providers that do not author one (eForms) fall back to the
    // layout derived from the schema's root sections.
    getPageLayout?(
        formKey: string,
        version: string,
    ): PublicationFormPageLayout | null;
    buildInitialAnswers?(
        formKey: string,
        seed: PublicationFormSeed,
    ): PublicationFormInitialAnswers;
    // The answers a new form of this key starts from when it follows a published
    // notice about the same subject — the eForms contract-modification notice
    // after the award notice, or after the previous modification. Only what the
    // new form lays out itself is kept, and the app's own answers are left to the
    // seed, which `createForm` lays over the result. Left unimplemented by a
    // provider whose notices never restate an earlier one.
    buildCarriedOverAnswers?(
        formKey: string,
        version: string,
        previousAnswers: PublicationFormAnswers,
    ): PublicationFormInitialAnswers;
    // Whether this form key may be corrected by a corrigendum. Backed by an
    // explicit form-key set inside the provider, so a form the provider serves
    // stays closed until it is listed: several unrelated notices share one
    // provider, and only some of them have a correction path at all.
    supportsCorrigendum?(formKey: string): boolean;
    // The notice-level Change answers that turn a form into a corrigendum
    // (provider-specific; the eForms Change section does not apply to every
    // notice family).
    buildCorrigendumChangeAnswers?(
        formKey: string,
        corrigendum: PublicationFormCorrigendumSeedData,
    ): Record<PublicationFormAnswerKey, string>;
    buildConcedentOrganizationValues?(
        formKey: string,
        organization: ConcedentOrganizationSeedData,
    ): Record<PublicationFormAnswerKey, string>;
    validate(
        answers: PublicationFormAnswers,
        options?: PublicationFormValidationOptions,
    ): Promise<PublicationFormValidationReport>;
    // The answers without those a draft keeps behind a closed gate, applied
    // when a submission freezes them: where the registry itself is the
    // publisher the stored answers are the notice, so what the author could no
    // longer see must not be recorded as published. Left unimplemented by a
    // provider whose serializer prunes hidden values on the way out.
    clearHiddenAnswers?(
        answers: PublicationFormAnswers,
    ): PublicationFormAnswers;
    // Set when a passing report can go stale without the answers changing —
    // rules that compare against the current day (a submission deadline that
    // must still be in the future). The ReadyToSubmit checkpoint certifies
    // answers, so it cannot excuse revalidation for such a provider.
    readonly validationDependsOnCurrentDate?: boolean;
    serializeOutput?(
        answers: PublicationFormAnswers,
    ): Promise<SerializedOutput>;
    // Renders a serialized notice as a PDF through the publisher's own service,
    // for a publisher that owns how the notice reads (TED renders eForms
    // notices itself, numbering and laying out the sections the way the
    // published notice does). It takes the artifact rather than the answers so
    // a published notice is rendered from the exact bytes that were submitted,
    // while a preview passes a fresh `serializeOutput` of the current answers.
    // Left unimplemented by a provider with no such service, where the registry
    // renders the document from the answers instead.
    renderPdf?(serializedOutput: string): Promise<Buffer>;
    // `serializedOutput` is null exactly for a provider that implements no
    // `serializeOutput`: there is no artifact to transmit, and the hand-over is
    // the attempt itself.
    submit?(
        serializedOutput: string | null,
        noticeAuthorEmail: string,
    ): Promise<PublicationFormSubmissionReceipt>;
    // Left unimplemented by a provider that publishes with no external
    // counterparty: there is nothing to poll, so an accepted hand-over is itself
    // the publication and the submission never waits for a status sweep.
    checkPublicationStatus?(
        externalId: string,
    ): Promise<PublicationFormPublicationStatus>;
    // True for a form whose publication is confirmed by an officer rather than
    // by a counterparty: the notice is announced out of band — a Държавен
    // вестник issue that no service will ever report — so the hand-over parks at
    // Submitted and waits for a person to say it appeared. Answering false, or
    // leaving the hook unimplemented, keeps the provider's existing behaviour,
    // which is what every other form relies on.
    //
    // A corrigendum may reuse its original's form key, so the key alone cannot
    // decide this where the two differ; the caller states which it is holding.
    // Omitting the option means an original notice, which is what every caller
    // that has no corrigendum path to distinguish is holding.
    awaitsPublicationConfirmation?(
        formKey: string,
        options?: AwaitsPublicationConfirmationOptions,
    ): boolean;
}
