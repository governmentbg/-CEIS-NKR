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
import { OpeningDecisionDocumentStatus } from "./opening-decision-document-status";
import {
    isValidOpeningDecisionDocumentType,
    type OpeningDecisionDocumentType,
} from "./opening-decision-document-type";

export interface OpeningDecisionDocumentProps extends IAuditedEntity {
    readonly id: string;
    readonly openingDecisionId: string;
    readonly type: OpeningDecisionDocumentType;
    readonly status: OpeningDecisionDocumentStatus;
    readonly documentId: string;
    readonly publicationDocumentId: string | null;
}

export interface CreateOpeningDecisionDocumentInput {
    readonly openingDecisionId: string;
    readonly type: OpeningDecisionDocumentType;
    readonly documentId: string;
    readonly publicationDocumentId: string;
}

export class OpeningDecisionDocument extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _openingDecisionId: string;
    private readonly _type: OpeningDecisionDocumentType;
    private _status: OpeningDecisionDocumentStatus;
    private readonly _documentId: string;
    private readonly _publicationDocumentId: string | null;

    public constructor(props: OpeningDecisionDocumentProps) {
        super(props);
        this._id = props.id;
        this._openingDecisionId = props.openingDecisionId;
        this._type = props.type;
        this._status = props.status;
        this._documentId = props.documentId;
        this._publicationDocumentId = props.publicationDocumentId;
    }

    public get id(): string {
        return this._id;
    }

    public get openingDecisionId(): string {
        return this._openingDecisionId;
    }

    public get type(): OpeningDecisionDocumentType {
        return this._type;
    }

    public get status(): OpeningDecisionDocumentStatus {
        return this._status;
    }

    public get documentId(): string {
        return this._documentId;
    }

    // The publication as it stood when this version was generated. Every version
    // created from now on carries one; null only on versions generated before the
    // snapshot existed, which the download and the interface surface rather than
    // hide.
    public get publicationDocumentId(): string | null {
        return this._publicationDocumentId;
    }

    public static create(
        input: CreateOpeningDecisionDocumentInput,
    ): Result<{ openingDecisionDocument: OpeningDecisionDocument }> {
        const issues: ValidationIssue[] = [
            ...validation.validateUuId({
                path: ["openingDecisionId"],
                value: input.openingDecisionId,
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

        if (!isValidOpeningDecisionDocumentType(input.type)) {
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

        const openingDecisionDocument = new OpeningDecisionDocument({
            id: createUuid(),
            openingDecisionId: input.openingDecisionId,
            type: input.type,
            status: OpeningDecisionDocumentStatus.Active,
            documentId: input.documentId,
            publicationDocumentId: input.publicationDocumentId,
        });

        return success({ openingDecisionDocument });
    }

    public archive(): void {
        this._status = OpeningDecisionDocumentStatus.Archived;
    }
}
