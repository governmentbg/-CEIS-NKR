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
import { AmendmentDecisionDocumentStatus } from "./amendment-decision-document-status";

export interface AmendmentDecisionDocumentProps extends IAuditedEntity {
    readonly id: string;
    readonly amendmentDecisionId: string;
    readonly status: AmendmentDecisionDocumentStatus;
    readonly documentId: string;
    readonly publicationDocumentId: string | null;
}

export interface CreateAmendmentDecisionDocumentInput {
    readonly amendmentDecisionId: string;
    readonly documentId: string;
    readonly publicationDocumentId: string;
}

export class AmendmentDecisionDocument extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _amendmentDecisionId: string;
    private _status: AmendmentDecisionDocumentStatus;
    private readonly _documentId: string;
    private readonly _publicationDocumentId: string | null;

    public constructor(props: AmendmentDecisionDocumentProps) {
        super(props);
        this._id = props.id;
        this._amendmentDecisionId = props.amendmentDecisionId;
        this._status = props.status;
        this._documentId = props.documentId;
        this._publicationDocumentId = props.publicationDocumentId;
    }

    public get id(): string {
        return this._id;
    }

    public get amendmentDecisionId(): string {
        return this._amendmentDecisionId;
    }

    public get status(): AmendmentDecisionDocumentStatus {
        return this._status;
    }

    public get documentId(): string {
        return this._documentId;
    }

    // The corrigendum as it stood when this version was generated. Every version
    // created from now on carries one; null only on versions generated before the
    // snapshot existed, which the download and the interface surface rather than
    // hide.
    public get publicationDocumentId(): string | null {
        return this._publicationDocumentId;
    }

    public static create(
        input: CreateAmendmentDecisionDocumentInput,
    ): Result<{ amendmentDecisionDocument: AmendmentDecisionDocument }> {
        const issues: ValidationIssue[] = [
            ...validation.validateUuId({
                path: ["amendmentDecisionId"],
                value: input.amendmentDecisionId,
                isRequired: true,
            }),
            ...validation.validateUuId({
                path: ["documentId"],
                value: input.documentId,
                isRequired: true,
            }),
            ...validation.validateUuId({
                path: ["publicationDocumentId"],
                value: input.publicationDocumentId,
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

        const amendmentDecisionDocument = new AmendmentDecisionDocument({
            id: createUuid(),
            amendmentDecisionId: input.amendmentDecisionId,
            status: AmendmentDecisionDocumentStatus.Active,
            documentId: input.documentId,
            publicationDocumentId: input.publicationDocumentId,
        });

        return success({ amendmentDecisionDocument });
    }

    public archive(): void {
        this._status = AmendmentDecisionDocumentStatus.Archived;
    }
}
