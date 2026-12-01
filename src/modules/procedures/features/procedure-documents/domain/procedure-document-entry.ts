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

export interface ProcedureDocumentEntryProps extends IAuditedEntity {
    readonly id: string;
    readonly procedureDocumentId: string;
    readonly documentId: string;
    readonly activeUntil: Date | null;
    readonly isPublic: boolean;
    readonly sourceProcedureDocumentEntryId: string | null;
}

export interface CreateProcedureDocumentEntryInput {
    readonly procedureDocumentId: string;
    readonly documentId: string;
}

export class ProcedureDocumentEntry extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _procedureDocumentId: string;
    private readonly _documentId: string;
    private _activeUntil: Date | null;
    private _isPublic: boolean;
    private readonly _sourceProcedureDocumentEntryId: string | null;

    public constructor(props: ProcedureDocumentEntryProps) {
        super(props);
        this._id = props.id;
        this._procedureDocumentId = props.procedureDocumentId;
        this._documentId = props.documentId;
        this._activeUntil = props.activeUntil
            ? new Date(props.activeUntil)
            : null;
        this._isPublic = props.isPublic;
        this._sourceProcedureDocumentEntryId =
            props.sourceProcedureDocumentEntryId;
    }

    public get id(): string {
        return this._id;
    }

    public get procedureDocumentId(): string {
        return this._procedureDocumentId;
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

    public get sourceProcedureDocumentEntryId(): string | null {
        return this._sourceProcedureDocumentEntryId;
    }

    public static create(
        input: CreateProcedureDocumentEntryInput,
    ): Result<ProcedureDocumentEntry> {
        const issues: ValidationIssue[] = [
            ...validation.validateUuId({
                path: ["procedureDocumentId"],
                value: input.procedureDocumentId,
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
            new ProcedureDocumentEntry({
                id: createUuid(),
                procedureDocumentId: input.procedureDocumentId,
                documentId: input.documentId,
                activeUntil: null,
                isPublic: true,
                sourceProcedureDocumentEntryId: null,
            }),
        );
    }

    // Builds a fresh, active copy of this entry re-parented onto a new document,
    // carrying a back-reference to this entry as its source and reusing the same
    // (shared) document blob. Used when an amendment copies a document off the
    // original. Every value comes from this persisted entry or a freshly
    // generated document id, so there is nothing external to validate and the
    // copy cannot fail.
    public copyForAmendment(
        procedureDocumentId: string,
    ): ProcedureDocumentEntry {
        return new ProcedureDocumentEntry({
            id: createUuid(),
            procedureDocumentId,
            documentId: this._documentId,
            activeUntil: null,
            isPublic: this._isPublic,
            sourceProcedureDocumentEntryId: this._id,
        });
    }

    // Promotes a version that was added inside an amendment into a first-class
    // entry on the original document during apply-back: a fresh entry over the
    // same shared blob, keeping the copy's active/superseded state and
    // visibility, with no amendment source (it is now an original entry). Mirror
    // of copyForAmendment in the opposite direction.
    public copyForOriginal(
        procedureDocumentId: string,
    ): ProcedureDocumentEntry {
        return new ProcedureDocumentEntry({
            id: createUuid(),
            procedureDocumentId,
            documentId: this._documentId,
            activeUntil: this._activeUntil ? new Date(this._activeUntil) : null,
            isPublic: this._isPublic,
            sourceProcedureDocumentEntryId: null,
        });
    }

    // Syncs this original entry to the final state its amendment copy ended on
    // when the amendment is applied back: the version may have been superseded
    // (activeUntil set) while the amendment was edited, and its visibility is the
    // one the copy carried over. Both values were already validated on the copy,
    // so they are mirrored directly.
    public syncFromAmendmentCopy(copy: ProcedureDocumentEntry): void {
        this._activeUntil = copy._activeUntil
            ? new Date(copy._activeUntil)
            : null;
        this._isPublic = copy._isPublic;
    }

    public deactivate(at: Date): void {
        this._activeUntil = new Date(at);
    }
}
