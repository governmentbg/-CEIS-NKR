import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { validation } from "@/building-blocks/domain/validation";
import { concessionExecutionInfoFormKey } from "./concession-execution-info-form-key";
import { ConcessionExecutionInfoStatus } from "./concession-execution-info-status";

export interface ConcessionExecutionInfoProps extends IAuditedEntity {
    readonly id: string;
    readonly concessionId: string;
    readonly publicationFormId: string;
    readonly formKey: string;
    readonly reportingYear: number;
    readonly status: ConcessionExecutionInfoStatus;
    readonly publishedAt: Date | null;
}

export interface CreateConcessionExecutionInfoInput {
    readonly concessionId: string;
    readonly publicationFormId: string;
    readonly formKey: string;
    readonly reportingYear: number;
}

// The register's record of one yearly «Информация за изпълнение на концесионен
// договор». It changes nothing about the concession, so it has no transitions
// of its own beyond mirroring the shared form's status; the reporting year is
// the caller's to validate against the concession before creation and immutable
// from then on (docs/adr/0026-concession-execution-info-forms.md).
export class ConcessionExecutionInfo extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _concessionId: string;
    private readonly _publicationFormId: string;
    private readonly _formKey: string;
    private readonly _reportingYear: number;
    private _status: ConcessionExecutionInfoStatus;
    private _publishedAt: Date | null;

    public constructor(props: ConcessionExecutionInfoProps) {
        super(props);
        this._id = props.id;
        this._concessionId = props.concessionId;
        this._publicationFormId = props.publicationFormId;
        this._formKey = props.formKey;
        this._reportingYear = props.reportingYear;
        this._status = props.status;
        this._publishedAt = props.publishedAt
            ? new Date(props.publishedAt)
            : null;
    }

    public get id(): string {
        return this._id;
    }

    public get concessionId(): string {
        return this._concessionId;
    }

    public get publicationFormId(): string {
        return this._publicationFormId;
    }

    public get formKey(): string {
        return this._formKey;
    }

    public get reportingYear(): number {
        return this._reportingYear;
    }

    public get status(): ConcessionExecutionInfoStatus {
        return this._status;
    }

    public get publishedAt(): Date | null {
        return this._publishedAt ? new Date(this._publishedAt) : null;
    }

    public get isPublished(): boolean {
        return this._status === ConcessionExecutionInfoStatus.Published;
    }

    public static create(
        input: CreateConcessionExecutionInfoInput,
    ): Result<ConcessionExecutionInfo> {
        const issues = [
            ...validation.validateUuId({
                path: ["concessionId"],
                value: input.concessionId,
                isRequired: true,
            }),
            ...validation.validateUuId({
                path: ["publicationFormId"],
                value: input.publicationFormId,
                isRequired: true,
            }),
        ];

        if (input.formKey !== concessionExecutionInfoFormKey) {
            issues.push({
                path: ["formKey"],
                messageKeyword: validation.keywords.invalid,
            });
        }

        if (!Number.isInteger(input.reportingYear)) {
            issues.push({
                path: ["reportingYear"],
                messageKeyword: validation.keywords.invalidNumber,
            });
        }

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        return success(
            new ConcessionExecutionInfo({
                id: createUuid(),
                concessionId: input.concessionId,
                publicationFormId: input.publicationFormId,
                formKey: input.formKey,
                reportingYear: input.reportingYear,
                status: ConcessionExecutionInfoStatus.Draft,
                publishedAt: null,
            }),
        );
    }

    // Reaching Published also stamps when that happened, in the same change as
    // the status itself, so a report is never recorded as published with no
    // publication date. The first stamp wins: a redelivered publication event
    // must not move the date the report was published on.
    public syncStatus(
        status: ConcessionExecutionInfoStatus,
        publishedAt?: Date,
    ): void {
        this._status = status;

        if (
            status === ConcessionExecutionInfoStatus.Published &&
            this._publishedAt === null
        ) {
            this._publishedAt = publishedAt ?? new Date();
        }
    }
}
