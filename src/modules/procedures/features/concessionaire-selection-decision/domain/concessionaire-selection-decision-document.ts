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
import { ConcessionaireSelectionDecisionDocumentStatus } from "./concessionaire-selection-decision-document-status";

export interface ConcessionaireSelectionDecisionDocumentProps
    extends IAuditedEntity {
    readonly id: string;
    readonly concessionaireSelectionDecisionId: string;
    readonly status: ConcessionaireSelectionDecisionDocumentStatus;
    readonly documentId: string;
}

export interface CreateConcessionaireSelectionDecisionDocumentInput {
    readonly concessionaireSelectionDecisionId: string;
    readonly documentId: string;
}

export class ConcessionaireSelectionDecisionDocument extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _concessionaireSelectionDecisionId: string;
    private _status: ConcessionaireSelectionDecisionDocumentStatus;
    private readonly _documentId: string;

    public constructor(props: ConcessionaireSelectionDecisionDocumentProps) {
        super(props);
        this._id = props.id;
        this._concessionaireSelectionDecisionId =
            props.concessionaireSelectionDecisionId;
        this._status = props.status;
        this._documentId = props.documentId;
    }

    public get id(): string {
        return this._id;
    }

    public get concessionaireSelectionDecisionId(): string {
        return this._concessionaireSelectionDecisionId;
    }

    public get status(): ConcessionaireSelectionDecisionDocumentStatus {
        return this._status;
    }

    public get documentId(): string {
        return this._documentId;
    }

    public static create(
        input: CreateConcessionaireSelectionDecisionDocumentInput,
    ): Result<{
        concessionaireSelectionDecisionDocument: ConcessionaireSelectionDecisionDocument;
    }> {
        const issues: ValidationIssue[] = [
            ...validation.validateUuId({
                path: ["concessionaireSelectionDecisionId"],
                value: input.concessionaireSelectionDecisionId,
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

        const concessionaireSelectionDecisionDocument =
            new ConcessionaireSelectionDecisionDocument({
                id: createUuid(),
                concessionaireSelectionDecisionId:
                    input.concessionaireSelectionDecisionId,
                status: ConcessionaireSelectionDecisionDocumentStatus.Active,
                documentId: input.documentId,
            });

        return success({ concessionaireSelectionDecisionDocument });
    }

    public archive(): void {
        this._status = ConcessionaireSelectionDecisionDocumentStatus.Archived;
    }
}
