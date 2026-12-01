import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    failure,
    failureKind,
    type Result,
    success,
    type ValidationIssue,
} from "@/building-blocks/domain/result";
import { validation } from "@/building-blocks/domain/validation";

export interface ConcessionDocumentEntryProps extends IAuditedEntity {
    readonly id: string;
    readonly concessionDocumentId: string;
    readonly documentId: string;
    readonly activeUntil: Date | null;
    readonly isPublic: boolean;
    readonly sourceConcessionDocumentEntryId: string | null;
}

export interface CreateConcessionDocumentEntryInput {
    readonly concessionDocumentId: string;
    readonly documentId: string;
}

export class ConcessionDocumentEntry extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _concessionDocumentId: string;
    private readonly _documentId: string;
    private _activeUntil: Date | null;
    private _isPublic: boolean;
    private readonly _sourceConcessionDocumentEntryId: string | null;

    public constructor(props: ConcessionDocumentEntryProps) {
        super(props);
        this._id = props.id;
        this._concessionDocumentId = props.concessionDocumentId;
        this._documentId = props.documentId;
        this._activeUntil = props.activeUntil
            ? new Date(props.activeUntil)
            : null;
        this._isPublic = props.isPublic;
        this._sourceConcessionDocumentEntryId =
            props.sourceConcessionDocumentEntryId;
    }

    public get id(): string {
        return this._id;
    }

    public get concessionDocumentId(): string {
        return this._concessionDocumentId;
    }

    public get documentId(): string {
        return this._documentId;
    }

    public get activeUntil(): Date | null {
        return this._activeUntil ? new Date(this._activeUntil) : null;
    }

    public get isActive(): boolean {
        return this._activeUntil === null;
    }

    public get isPublic(): boolean {
        return this._isPublic;
    }

    public get sourceConcessionDocumentEntryId(): string | null {
        return this._sourceConcessionDocumentEntryId;
    }

    public static create(
        input: CreateConcessionDocumentEntryInput,
    ): Result<ConcessionDocumentEntry> {
        const issues: ValidationIssue[] = [
            ...validation.validateUuId({
                path: ["concessionDocumentId"],
                value: input.concessionDocumentId,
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

        return success(
            new ConcessionDocumentEntry({
                id: createUuid(),
                concessionDocumentId: input.concessionDocumentId,
                documentId: input.documentId,
                activeUntil: null,
                isPublic: true,
                sourceConcessionDocumentEntryId: null,
            }),
        );
    }

    // A fresh active entry over this entry's own (shared) document blob, carrying
    // a back-reference to this entry. Used when an amendment copies a document off
    // the original. Every other value comes from this persisted entry, so the one
    // thing to check is that this entry is not itself an amendment copy: only an
    // entry on an original document is a valid copy source, so the back-reference
    // chain stays one link long.
    public copyForAmendment(
        concessionDocumentId: string,
    ): Result<ConcessionDocumentEntry> {
        if (this._sourceConcessionDocumentEntryId !== null) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.concessions.errors
                        .documentEntryAlreadyAmendmentCopy,
            });
        }

        return success(
            new ConcessionDocumentEntry({
                id: createUuid(),
                concessionDocumentId,
                documentId: this._documentId,
                activeUntil: null,
                isPublic: this._isPublic,
                sourceConcessionDocumentEntryId: this._id,
            }),
        );
    }

    // Promotes a version added inside an amendment into a first-class entry on
    // the original document during apply-back: a fresh entry over the same shared
    // blob, keeping the copy's active/superseded state and visibility, with no
    // amendment source (it is now an original entry). Mirror of copyForAmendment
    // in the opposite direction.
    public copyForOriginal(
        concessionDocumentId: string,
    ): ConcessionDocumentEntry {
        return new ConcessionDocumentEntry({
            id: createUuid(),
            concessionDocumentId,
            documentId: this._documentId,
            activeUntil: this._activeUntil ? new Date(this._activeUntil) : null,
            isPublic: this._isPublic,
            sourceConcessionDocumentEntryId: null,
        });
    }

    // Syncs this original entry to the final state its amendment copy ended on
    // when the amendment is applied back: the version may have been superseded
    // (activeUntil set) while the amendment was edited, and its visibility is the
    // one the copy carried over. Both values were already validated on the copy,
    // so they are mirrored directly.
    public syncFromAmendmentCopy(copy: ConcessionDocumentEntry): void {
        this._activeUntil = copy._activeUntil
            ? new Date(copy._activeUntil)
            : null;
        this._isPublic = copy._isPublic;
    }

    public deactivate(at: Date): void {
        this._activeUntil = new Date(at);
    }
}
