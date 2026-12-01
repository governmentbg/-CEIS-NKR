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
    type ValidationIssue,
} from "@/building-blocks/domain/result";
import { validation } from "@/building-blocks/domain/validation";
import { ConcessionTerminationInfoDocumentStatus } from "./concession-termination-info-document-status";

export interface ConcessionTerminationInfoDocumentProps extends IAuditedEntity {
    readonly id: string;
    readonly concessionTerminationInfoId: string;
    readonly status: ConcessionTerminationInfoDocumentStatus;
    readonly documentId: string;
}

export interface CreateConcessionTerminationInfoDocumentInput {
    readonly concessionTerminationInfoId: string;
    readonly documentId: string;
}

export class ConcessionTerminationInfoDocument extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _concessionTerminationInfoId: string;
    private _status: ConcessionTerminationInfoDocumentStatus;
    private readonly _documentId: string;

    public constructor(props: ConcessionTerminationInfoDocumentProps) {
        super(props);
        this._id = props.id;
        this._concessionTerminationInfoId = props.concessionTerminationInfoId;
        this._status = props.status;
        this._documentId = props.documentId;
    }

    public get id(): string {
        return this._id;
    }

    public get concessionTerminationInfoId(): string {
        return this._concessionTerminationInfoId;
    }

    public get status(): ConcessionTerminationInfoDocumentStatus {
        return this._status;
    }

    public get documentId(): string {
        return this._documentId;
    }

    public static create(
        input: CreateConcessionTerminationInfoDocumentInput,
    ): Result<{
        concessionTerminationInfoDocument: ConcessionTerminationInfoDocument;
    }> {
        const issues: ValidationIssue[] = [
            ...validation.validateUuId({
                path: ["concessionTerminationInfoId"],
                value: input.concessionTerminationInfoId,
                isRequired: true,
            }),
            ...validation.validateUuId({
                path: ["documentId"],
                value: input.documentId,
                isRequired: true,
            }),
        ];

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        return success({
            concessionTerminationInfoDocument:
                new ConcessionTerminationInfoDocument({
                    id: createUuid(),
                    concessionTerminationInfoId:
                        input.concessionTerminationInfoId,
                    status: ConcessionTerminationInfoDocumentStatus.Active,
                    documentId: input.documentId,
                }),
        });
    }

    public archive(): void {
        this._status = ConcessionTerminationInfoDocumentStatus.Archived;
    }
}
