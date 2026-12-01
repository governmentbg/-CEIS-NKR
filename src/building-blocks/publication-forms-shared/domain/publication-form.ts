import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "../../domain/audited-entity";
import { keywords } from "../../domain/domain-keywords";
import { createUuid } from "../../domain/ids";
import {
    type FailureResult,
    failure,
    failureKind,
    type Result,
    success,
} from "../../domain/result";
import { StringType } from "../../domain/string-type";
import { validation } from "../../domain/validation";
import { PublicationFormStatusChangedEvent } from "./domain-events";
import {
    areAnswersEquivalent,
    type PublicationFormAnswers,
    trimAnswerValues,
} from "./publication-form-answers";
import { publicationFormExportErrorKeywords } from "./publication-form-export-error-keywords";
import {
    isValidPublicationFormKind,
    type PublicationFormKind,
} from "./publication-form-kind";
import { PublicationFormStatus } from "./publication-form-status";

export interface PublicationFormStatusChangeResult {
    readonly domainEvents: readonly PublicationFormStatusChangedEvent[];
}

export interface PublicationFormProps extends IAuditedEntity {
    readonly id: string;
    readonly formKey: string;
    readonly kind: PublicationFormKind;
    readonly providerVersion: string;
    readonly status: PublicationFormStatus;
    readonly answers: PublicationFormAnswers;
    readonly exportedDocumentId: string | null;
    readonly correctedNoticeVersionIdentifier: string | null;
    readonly isMigrated: boolean;
}

export interface CreatePublicationFormInput {
    readonly id?: string;
    readonly formKey: string;
    readonly kind: PublicationFormKind;
    readonly providerVersion: string;
    readonly answers: PublicationFormAnswers;
    // Set only when the form is created as a corrigendum: the version identifier
    // of the publication it corrects.
    readonly correctedNoticeVersionIdentifier?: string;
}

export class PublicationForm extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _formKey: string;
    private readonly _kind: PublicationFormKind;
    private readonly _providerVersion: string;
    private _status: PublicationFormStatus;
    private _answers: PublicationFormAnswers;
    private _exportedDocumentId: string | null;
    private readonly _correctedNoticeVersionIdentifier: string | null;
    private readonly _isMigrated: boolean;

    public constructor(props: PublicationFormProps) {
        super(props);
        this._id = props.id;
        this._formKey = props.formKey;
        this._kind = props.kind;
        this._providerVersion = props.providerVersion;
        this._status = props.status;
        this._answers = props.answers;
        this._exportedDocumentId = props.exportedDocumentId;
        this._correctedNoticeVersionIdentifier =
            props.correctedNoticeVersionIdentifier;
        this._isMigrated = props.isMigrated;
    }

    public get id(): string {
        return this._id;
    }

    public get formKey(): string {
        return this._formKey;
    }

    public get kind(): PublicationFormKind {
        return this._kind;
    }

    public get providerVersion(): string {
        return this._providerVersion;
    }

    public get status(): PublicationFormStatus {
        return this._status;
    }

    public get answers(): PublicationFormAnswers {
        return this._answers;
    }

    public get exportedDocumentId(): string | null {
        return this._exportedDocumentId;
    }

    // The version identifier of the publication this form corrects, fixed when
    // the corrigendum was created and null on an original notice. The corrigendum
    // reference lives here as well as in the answers so it stays re-derivable
    // server-side: the change overlay is applied once at creation, and a save
    // must not be able to drift it.
    public get correctedNoticeVersionIdentifier(): string | null {
        return this._correctedNoticeVersionIdentifier;
    }

    public get isMigrated(): boolean {
        return this._isMigrated;
    }

    // Whether this form corrects an earlier publication. Derived from the
    // reference rather than stored separately, so the two can never disagree.
    // A corrigendum may reuse the very form key its original used, which is why
    // a decision that differs between the two cannot be made on the key alone.
    public get isCorrigendum(): boolean {
        return this._correctedNoticeVersionIdentifier !== null;
    }

    public static create(
        input: CreatePublicationFormInput,
    ): Result<PublicationForm> {
        const id = input.id?.trim() || createUuid();
        const formKey = input.formKey.trim();
        const providerVersion = input.providerVersion.trim();
        const issues = [
            ...validation.validateUuId({
                path: ["id"],
                value: id,
                isRequired: true,
            }),
            ...validation.validateRequiredText({
                path: ["formKey"],
                value: formKey,
                maxLength: StringType.Text250,
            }),
            ...validation.validateRequiredText({
                path: ["providerVersion"],
                value: providerVersion,
                maxLength: StringType.Text250,
            }),
        ];

        if (issues.length > 0 || !isValidPublicationFormKind(input.kind)) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: keywords.publicationForms.errors.invalid,
                issues,
            });
        }

        return success(
            new PublicationForm({
                id,
                formKey,
                kind: input.kind,
                providerVersion,
                status: PublicationFormStatus.Draft,
                answers: trimAnswerValues(input.answers),
                exportedDocumentId: null,
                correctedNoticeVersionIdentifier:
                    input.correctedNoticeVersionIdentifier?.trim() || null,
                // A form authored here, including a corrigendum or amendment
                // seeded from an imported one.
                isMigrated: false,
            }),
        );
    }

    public updateAnswers(
        answers: PublicationFormAnswers,
    ): Result<PublicationFormStatusChangeResult> {
        if (!this.isEditable()) {
            return failure({
                kind: failureKind.state,
                messageKeyword: keywords.publicationForms.errors.notEditable,
            });
        }

        const trimmedAnswers = trimAnswerValues(answers);
        const changesAnswers = !areAnswersEquivalent(
            trimmedAnswers,
            this._answers,
        );
        this._answers = trimmedAnswers;

        // The ReadyToSubmit checkpoint certifies the exact answers it was
        // earned with, so changing them demotes the form back to Draft and the
        // next submit must revalidate; an unchanged update keeps the
        // checkpoint.
        if (
            changesAnswers &&
            this._status === PublicationFormStatus.ReadyToSubmit
        ) {
            return success(this.returnToDraft());
        }

        return success({ domainEvents: [] });
    }

    public beginSubmitting(): Result {
        if (this._status === PublicationFormStatus.Submitting) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.publicationForms.errors.submissionInFlight,
            });
        }

        if (
            this._status !== PublicationFormStatus.Draft &&
            this._status !== PublicationFormStatus.ReadyToSubmit &&
            this._status !== PublicationFormStatus.PublicationFailed
        ) {
            return this.invalidTransition();
        }

        this._status = PublicationFormStatus.Submitting;

        return success();
    }

    // Certifies the current answers as provider-validated so the next submit
    // can skip revalidation while they stay unchanged. Re-certifying an
    // existing checkpoint changes nothing and emits no events.
    public markReadyToSubmit(): Result<PublicationFormStatusChangeResult> {
        if (this._status === PublicationFormStatus.ReadyToSubmit) {
            return success({ domainEvents: [] });
        }

        if (
            this._status !== PublicationFormStatus.Draft &&
            this._status !== PublicationFormStatus.PublicationFailed
        ) {
            return this.invalidTransition();
        }

        const previousStatus = this._status;
        this._status = PublicationFormStatus.ReadyToSubmit;

        return success(this.buildStatusChangeResult(previousStatus));
    }

    // Reopens the form after a terminally unsuccessful attempt: either the
    // scheduled submission failed (Submitting) or the publisher later refused
    // the submitted notice (Submitted). The author can fix and submit again.
    public returnToReadyToSubmit(): Result<PublicationFormStatusChangeResult> {
        if (
            this._status !== PublicationFormStatus.Submitting &&
            this._status !== PublicationFormStatus.Submitted
        ) {
            return this.invalidTransition();
        }

        const previousStatus = this._status;
        this._status = PublicationFormStatus.ReadyToSubmit;

        return success(this.buildStatusChangeResult(previousStatus));
    }

    private returnToDraft(): PublicationFormStatusChangeResult {
        const previousStatus = this._status;
        this._status = PublicationFormStatus.Draft;

        return this.buildStatusChangeResult(previousStatus);
    }

    public markSubmitted(): Result {
        if (this._status !== PublicationFormStatus.Submitting) {
            return this.invalidTransition();
        }

        this._status = PublicationFormStatus.Submitted;

        return success();
    }

    // Publication is confirmed by the external publisher after the notice was
    // handed over, so the form arrives here only from Submitted. The actual
    // publication date travels on the emitted event for consumers that stamp it.
    public markPublished(
        publishedAt: Date,
    ): Result<PublicationFormStatusChangeResult> {
        if (this._status !== PublicationFormStatus.Submitted) {
            return this.invalidTransition();
        }

        const previousStatus = this._status;
        this._status = PublicationFormStatus.Published;

        return success(
            this.buildStatusChangeResult(previousStatus, publishedAt),
        );
    }

    // The publisher's own validation refused the submitted notice, so unlike
    // the other unsuccessful outcomes the form lands in a dedicated failure
    // status; the author can still fix the answers and submit again from it.
    public markPublicationFailed(): Result<PublicationFormStatusChangeResult> {
        if (this._status !== PublicationFormStatus.Submitted) {
            return this.invalidTransition();
        }

        const previousStatus = this._status;
        this._status = PublicationFormStatus.PublicationFailed;

        return success(this.buildStatusChangeResult(previousStatus));
    }

    // Attaches the published notice document, once. Only a published form may
    // carry one — the answers behind an unpublished form can still change — and
    // an existing document is never replaced, so the register always answers
    // with the document it answered with before.
    public attachExportedDocument(documentId: string): Result {
        if (this._status !== PublicationFormStatus.Published) {
            return this.invalidTransition();
        }

        if (this._exportedDocumentId) {
            return failure({
                kind: failureKind.state,
                messageKeyword: publicationFormExportErrorKeywords(
                    this._formKey,
                ).exportedDocumentAlreadyAttached,
            });
        }

        this._exportedDocumentId = documentId;

        return success();
    }

    // The officer takes back a notice that was waiting for their own
    // confirmation. It reopens the form exactly as returnToReadyToSubmit does,
    // but marks the event withdrawn: the transition is identical to the one a
    // stopped notice takes, and the caller returns its own owner in the same
    // transaction, so a failure handler acting on it too would race that write.
    public withdraw(): Result<PublicationFormStatusChangeResult> {
        if (this._status !== PublicationFormStatus.Submitted) {
            return this.invalidTransition();
        }

        const previousStatus = this._status;
        this._status = PublicationFormStatus.ReadyToSubmit;

        return success(
            this.buildStatusChangeResult(previousStatus, undefined, true),
        );
    }

    private buildStatusChangeResult(
        previousStatus: PublicationFormStatus,
        publishedAt?: Date,
        isWithdrawn?: boolean,
    ): PublicationFormStatusChangeResult {
        return {
            domainEvents: [
                PublicationFormStatusChangedEvent.create({
                    publicationFormId: this._id,
                    status: this._status,
                    previousStatus,
                    publishedAt: publishedAt ? publishedAt.toISOString() : null,
                    isWithdrawn,
                }),
            ],
        };
    }

    private isEditable(): boolean {
        if (this._isMigrated) {
            return false;
        }

        return (
            this._status === PublicationFormStatus.Draft ||
            this._status === PublicationFormStatus.ReadyToSubmit ||
            this._status === PublicationFormStatus.PublicationFailed
        );
    }

    private invalidTransition(): FailureResult {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                keywords.publicationForms.errors.invalidStatusTransition,
        });
    }
}
