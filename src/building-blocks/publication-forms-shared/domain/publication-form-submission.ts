import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "../../domain/audited-entity";
import { keywords } from "../../domain/domain-keywords";
import { createUuid } from "../../domain/ids";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "../../domain/result";
import { StringType } from "../../domain/string-type";
import { emailRegex, validation } from "../../domain/validation";
import { PublicationFormSubmittedEvent } from "./domain-events";
import type { PublicationFormAnswers } from "./publication-form-answers";
import {
    isTerminalPublicationFormSubmissionStatus,
    PublicationFormSubmissionStatus,
} from "./publication-form-submission-status";
import type { PublicationFormValidationReport } from "./publication-form-validation";

export interface PublicationFormSubmissionProps extends IAuditedEntity {
    readonly id: string;
    readonly publicationFormId: string;
    readonly attempt: number;
    readonly status: PublicationFormSubmissionStatus;
    readonly providerVersion: string;
    readonly noticeAuthorEmail: string | null;
    readonly submittedAnswers: PublicationFormAnswers;
    readonly validationReport: PublicationFormValidationReport | null;
    readonly serializedOutput: string | null;
    readonly externalId: string | null;
    readonly providerResponse: unknown;
    readonly externalPublicationNumber: string | null;
    readonly publishedAt: Date | null;
}

export interface CreatePublicationFormSubmissionInput {
    readonly id?: string;
    readonly publicationFormId: string;
    readonly attempt: number;
    readonly providerVersion: string;
    readonly noticeAuthorEmail: string;
    readonly submittedAnswers: PublicationFormAnswers;
    readonly status?: PublicationFormSubmissionStatus;
}

export interface PublicationFormSubmissionCreationResult {
    readonly submission: PublicationFormSubmission;
    readonly domainEvents: readonly PublicationFormSubmittedEvent[];
}

export class PublicationFormSubmission extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _publicationFormId: string;
    private readonly _attempt: number;
    private _status: PublicationFormSubmissionStatus;
    private readonly _providerVersion: string;
    private readonly _noticeAuthorEmail: string | null;
    private readonly _submittedAnswers: PublicationFormAnswers;
    private _validationReport: PublicationFormValidationReport | null;
    private _serializedOutput: string | null;
    private _externalId: string | null;
    private _providerResponse: unknown;
    private _externalPublicationNumber: string | null;
    private _publishedAt: Date | null;

    public constructor(props: PublicationFormSubmissionProps) {
        super(props);
        this._id = props.id;
        this._publicationFormId = props.publicationFormId;
        this._attempt = props.attempt;
        this._status = props.status;
        this._providerVersion = props.providerVersion;
        this._noticeAuthorEmail = props.noticeAuthorEmail;
        this._submittedAnswers = props.submittedAnswers;
        this._validationReport = props.validationReport;
        this._serializedOutput = props.serializedOutput;
        this._externalId = props.externalId;
        this._providerResponse = props.providerResponse;
        this._externalPublicationNumber = props.externalPublicationNumber;
        this._publishedAt = props.publishedAt;
    }

    public get id(): string {
        return this._id;
    }

    public get publicationFormId(): string {
        return this._publicationFormId;
    }

    public get attempt(): number {
        return this._attempt;
    }

    public get status(): PublicationFormSubmissionStatus {
        return this._status;
    }

    public get providerVersion(): string {
        return this._providerVersion;
    }

    public get noticeAuthorEmail(): string | null {
        return this._noticeAuthorEmail;
    }

    public get submittedAnswers(): PublicationFormAnswers {
        return this._submittedAnswers;
    }

    public get validationReport(): PublicationFormValidationReport | null {
        return this._validationReport;
    }

    public get serializedOutput(): string | null {
        return this._serializedOutput;
    }

    public get externalId(): string | null {
        return this._externalId;
    }

    public get providerResponse(): unknown {
        return this._providerResponse;
    }

    public get externalPublicationNumber(): string | null {
        return this._externalPublicationNumber;
    }

    public get publishedAt(): Date | null {
        return this._publishedAt;
    }

    // Creating an attempt IS the act of scheduling it, so the creation result
    // carries the PublicationFormSubmittedEvent that hands the attempt to the
    // worker; the caller dispatches it in the transaction that persists both.
    public static create(
        input: CreatePublicationFormSubmissionInput,
    ): Result<PublicationFormSubmissionCreationResult> {
        const id = input.id?.trim() || createUuid();
        const issues = [
            ...validation.validateUuId({
                path: ["id"],
                value: id,
                isRequired: true,
            }),
            ...validation.validateUuId({
                path: ["publicationFormId"],
                value: input.publicationFormId,
                isRequired: true,
            }),
            ...validation.validateRequiredText({
                path: ["noticeAuthorEmail"],
                value: input.noticeAuthorEmail,
                maxLength: StringType.Text250,
            }),
            ...validation.validateRegex({
                path: ["noticeAuthorEmail"],
                value: input.noticeAuthorEmail,
                regex: emailRegex,
                messageKeyword: validation.keywords.invalidEmail,
                isRequired: false,
            }),
        ];

        if (issues.length > 0 || input.attempt < 1) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: keywords.publicationForms.errors.invalid,
                issues,
            });
        }

        return success({
            submission: new PublicationFormSubmission({
                id,
                publicationFormId: input.publicationFormId,
                attempt: input.attempt,
                status:
                    input.status ?? PublicationFormSubmissionStatus.Validating,
                providerVersion: input.providerVersion,
                noticeAuthorEmail: input.noticeAuthorEmail.trim(),
                submittedAnswers: input.submittedAnswers,
                validationReport: null,
                serializedOutput: null,
                externalId: null,
                providerResponse: null,
                externalPublicationNumber: null,
                publishedAt: null,
            }),
            domainEvents: [
                PublicationFormSubmittedEvent.create({
                    publicationFormId: input.publicationFormId,
                    submissionId: id,
                }),
            ],
        });
    }

    public attachSerializedOutput(content: string): Result {
        if (this.isTerminal()) {
            return this.invalidTransition();
        }

        this._serializedOutput = content;

        return success();
    }

    public markValidationFailed(
        report: PublicationFormValidationReport,
    ): Result {
        if (this.isTerminal()) {
            return this.invalidTransition();
        }

        this._validationReport = report;
        this._status = PublicationFormSubmissionStatus.ValidationFailed;

        return success();
    }

    public markSubmitted(
        externalId: string | null,
        providerResponse: unknown,
    ): Result {
        if (this.isTerminal()) {
            return this.invalidTransition();
        }

        this._externalId = externalId;
        this._providerResponse = providerResponse;
        this._status = PublicationFormSubmissionStatus.Submitted;

        return success();
    }

    public markPublished(
        externalPublicationNumber: string | null,
        publishedAt: Date,
        providerResponse: unknown,
    ): Result {
        if (this.isTerminal()) {
            return this.invalidTransition();
        }

        this._externalPublicationNumber = externalPublicationNumber;
        this._publishedAt = publishedAt;
        this._providerResponse = providerResponse;
        this._status = PublicationFormSubmissionStatus.Published;

        return success();
    }

    public markPublicationFailed(providerResponse: unknown): Result {
        if (this.isTerminal()) {
            return this.invalidTransition();
        }

        this._providerResponse = providerResponse;
        this._status = PublicationFormSubmissionStatus.PublicationFailed;

        return success();
    }

    public markRejected(providerResponse: unknown): Result {
        if (this.isTerminal()) {
            return this.invalidTransition();
        }

        this._providerResponse = providerResponse;
        this._status = PublicationFormSubmissionStatus.Rejected;

        return success();
    }

    public markFailed(): Result {
        if (this.isTerminal()) {
            return this.invalidTransition();
        }

        this._status = PublicationFormSubmissionStatus.Failed;

        return success();
    }

    // The officer took the notice back before confirming it appeared. Recorded
    // as its own terminal status so the audit trail keeps a withdrawal
    // distinguishable from a publication that failed.
    public markWithdrawn(): Result {
        if (this.isTerminal()) {
            return this.invalidTransition();
        }

        this._status = PublicationFormSubmissionStatus.Withdrawn;

        return success();
    }

    private isTerminal(): boolean {
        return isTerminalPublicationFormSubmissionStatus(this._status);
    }

    private invalidTransition(): Result {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                keywords.publicationForms.errors.invalidStatusTransition,
        });
    }
}
