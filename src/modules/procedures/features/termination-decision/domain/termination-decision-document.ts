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
import { TerminationDecisionDocumentStatus } from "./termination-decision-document-status";
import {
    isValidTerminationDecisionDocumentType,
    type TerminationDecisionDocumentType,
} from "./termination-decision-document-type";

export interface TerminationDecisionDocumentProps extends IAuditedEntity {
    readonly id: string;
    readonly terminationDecisionId: string;
    readonly type: TerminationDecisionDocumentType;
    readonly status: TerminationDecisionDocumentStatus;
    readonly documentId: string;
}

export interface CreateTerminationDecisionDocumentInput {
    readonly terminationDecisionId: string;
    readonly type: TerminationDecisionDocumentType;
    readonly documentId: string;
}

export class TerminationDecisionDocument extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _terminationDecisionId: string;
    private readonly _type: TerminationDecisionDocumentType;
    private _status: TerminationDecisionDocumentStatus;
    private readonly _documentId: string;

    public constructor(props: TerminationDecisionDocumentProps) {
        super(props);
        this._id = props.id;
        this._terminationDecisionId = props.terminationDecisionId;
        this._type = props.type;
        this._status = props.status;
        this._documentId = props.documentId;
    }

    public get id(): string {
        return this._id;
    }

    public get terminationDecisionId(): string {
        return this._terminationDecisionId;
    }

    public get type(): TerminationDecisionDocumentType {
        return this._type;
    }

    public get status(): TerminationDecisionDocumentStatus {
        return this._status;
    }

    public get documentId(): string {
        return this._documentId;
    }

    public static create(
        input: CreateTerminationDecisionDocumentInput,
    ): Result<{ terminationDecisionDocument: TerminationDecisionDocument }> {
        const issues: ValidationIssue[] = [
            ...validation.validateUuId({
                path: ["terminationDecisionId"],
                value: input.terminationDecisionId,
                isRequired: true,
            }),
            ...validation.validateUuId({
                path: ["documentId"],
                value: input.documentId,
                isRequired: true,
            }),
        ];

        if (!isValidTerminationDecisionDocumentType(input.type)) {
            issues.push({
                path: ["type"],
                messageKeyword: validation.keywords.invalid,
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

        const terminationDecisionDocument = new TerminationDecisionDocument({
            id: createUuid(),
            terminationDecisionId: input.terminationDecisionId,
            type: input.type,
            status: TerminationDecisionDocumentStatus.Active,
            documentId: input.documentId,
        });

        return success({ terminationDecisionDocument });
    }

    public archive(): void {
        this._status = TerminationDecisionDocumentStatus.Archived;
    }
}
