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
import { StringType } from "@/building-blocks/domain/string-type";
import { validation } from "@/building-blocks/domain/validation";
import {
    ProcedureDocumentEntry,
    type ProcedureDocumentEntryProps,
} from "./procedure-document-entry";
import { ProcedureDocumentStatus } from "./procedure-document-status";
import {
    isValidProcedureDocumentType,
    type ProcedureDocumentType,
} from "./procedure-document-type";

export const ProcedureDocumentDescriptionMaxLength = StringType.Text250;

export interface ProcedureDocumentProps extends IAuditedEntity {
    readonly id: string;
    readonly procedureId: string;
    readonly type: ProcedureDocumentType;
    readonly description: string;
    readonly isPublic: boolean;
    readonly status: ProcedureDocumentStatus;
    readonly sourceProcedureDocumentId: string | null;
    readonly entries: ProcedureDocumentEntryProps[];
}

export interface CreateProcedureDocumentInput {
    readonly procedureId: string;
    readonly type: ProcedureDocumentType;
    readonly description: string;
    readonly documentId: string;
}

export class ProcedureDocument extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _procedureId: string;
    private readonly _type: ProcedureDocumentType;
    private _description: string;
    private _isPublic: boolean;
    private _status: ProcedureDocumentStatus;
    private readonly _sourceProcedureDocumentId: string | null;
    private readonly _entries: ProcedureDocumentEntry[];

    private _isPersisted: boolean;
    private _hasPendingRootChanges: boolean;
    private readonly _addedEntryIds: Set<string>;
    private readonly _updatedEntryIds: Set<string>;

    public constructor(props: ProcedureDocumentProps) {
        super(props);
        this._id = props.id;
        this._procedureId = props.procedureId;
        this._type = props.type;
        this._description = props.description;
        this._isPublic = props.isPublic;
        this._status = props.status;
        this._sourceProcedureDocumentId = props.sourceProcedureDocumentId;
        this._entries = props.entries.map(
            (entry) => new ProcedureDocumentEntry(entry),
        );

        this._isPersisted = true;
        this._hasPendingRootChanges = false;
        this._addedEntryIds = new Set();
        this._updatedEntryIds = new Set();
    }

    public get id(): string {
        return this._id;
    }

    public get procedureId(): string {
        return this._procedureId;
    }

    public get type(): ProcedureDocumentType {
        return this._type;
    }

    public get description(): string {
        return this._description;
    }

    public get isPublic(): boolean {
        return this._isPublic;
    }

    public get status(): ProcedureDocumentStatus {
        return this._status;
    }

    public get sourceProcedureDocumentId(): string | null {
        return this._sourceProcedureDocumentId;
    }

    public get isDeleted(): boolean {
        return this._status === ProcedureDocumentStatus.Deleted;
    }

    public get entries(): readonly ProcedureDocumentEntry[] {
        return [...this._entries];
    }

    public get activeEntry(): ProcedureDocumentEntry | null {
        return this._entries.find((entry) => entry.isActive) ?? null;
    }

    public get isPersisted(): boolean {
        return this._isPersisted;
    }

    public get hasPendingRootChanges(): boolean {
        return this._hasPendingRootChanges;
    }

    public get addedEntries(): readonly ProcedureDocumentEntry[] {
        return this._entries.filter((entry) =>
            this._addedEntryIds.has(entry.id),
        );
    }

    public get updatedEntries(): readonly ProcedureDocumentEntry[] {
        return this._entries.filter((entry) =>
            this._updatedEntryIds.has(entry.id),
        );
    }

    public static create(
        input: CreateProcedureDocumentInput,
    ): Result<ProcedureDocument> {
        const description = input.description.trim();
        const issues: ValidationIssue[] = [
            ...validation.validateUuId({
                path: ["procedureId"],
                value: input.procedureId,
                isRequired: true,
            }),
            ...validation.validateRequiredText({
                path: ["description"],
                value: description,
                maxLength: ProcedureDocumentDescriptionMaxLength,
            }),
        ];

        if (!isValidProcedureDocumentType(input.type)) {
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

        const procedureDocument = new ProcedureDocument({
            id: createUuid(),
            procedureId: input.procedureId,
            type: input.type,
            description,
            isPublic: true,
            status: ProcedureDocumentStatus.Active,
            sourceProcedureDocumentId: null,
            entries: [],
        });
        procedureDocument._isPersisted = false;

        const versionResult = procedureDocument.addVersion(input.documentId);
        if (!versionResult.isSuccess) {
            return versionResult;
        }

        return success(procedureDocument);
    }

    // Builds the unpersisted copy of this document that an amendment starts from:
    // same type, description, visibility and shared document blob, status reset
    // to Active, and a back-reference to this document plus its active entry so
    // apply-back can match copy to source. Only this document's active entry is
    // copied — the immutable version history stays on the original; the amendment
    // needs only the current version as its baseline. Guards its own state: a
    // deleted document, or one without an active entry, cannot be copied.
    public copyForAmendment(
        amendmentProcedureId: string,
    ): Result<ProcedureDocument> {
        if (this.isDeleted) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.procedureDocumentDeleted,
            });
        }

        const activeEntry = this.activeEntry;
        if (!activeEntry) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.procedureDocumentEntryNotFound,
            });
        }

        const copy = new ProcedureDocument({
            id: createUuid(),
            procedureId: amendmentProcedureId,
            type: this._type,
            description: this._description,
            isPublic: this._isPublic,
            status: ProcedureDocumentStatus.Active,
            sourceProcedureDocumentId: this._id,
            entries: [],
        });
        copy._isPersisted = false;

        const copiedEntry = activeEntry.copyForAmendment(copy._id);
        copy._entries.push(copiedEntry);
        copy._addedEntryIds.add(copiedEntry.id);

        return success(copy);
    }

    // Applies an amendment copy of this document back onto this original, in
    // place, during apply-back (docs/adr/0002-procedure-amendments.md,
    // "Apply-back"). The copy's root fields (description, visibility, deletion)
    // overwrite this original's, and its entries are reconciled: a copy entry
    // carrying a source back-reference syncs the matching original entry's
    // version state, while a version added inside the amendment (no source) is
    // promoted to a fresh entry on this original. This original keeps its id and
    // the version history the amendment never touched; the merged copy is deleted
    // separately. The caller pairs copy to original by sourceProcedureDocumentId,
    // so the copy always targets this document.
    public applyAmendmentCopy(copy: ProcedureDocument): Result {
        this._description = copy._description;
        this._isPublic = copy._isPublic;
        this._status = copy._status;
        this._hasPendingRootChanges = true;

        for (const copyEntry of copy._entries) {
            const sourceEntryId = copyEntry.sourceProcedureDocumentEntryId;
            if (sourceEntryId === null) {
                const promoted = copyEntry.copyForOriginal(this._id);
                this._entries.push(promoted);
                this._addedEntryIds.add(promoted.id);
                continue;
            }

            const originalEntry = this._entries.find(
                (entry) => entry.id === sourceEntryId,
            );
            if (!originalEntry) {
                return failure({
                    kind: failureKind.notFound,
                    messageKeyword:
                        keywords.procedures.errors
                            .procedureDocumentEntryNotFound,
                });
            }

            originalEntry.syncFromAmendmentCopy(copyEntry);
            this._updatedEntryIds.add(originalEntry.id);
        }

        return success();
    }

    public updateDescription(description: string): Result {
        if (this.isDeleted) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.procedureDocumentDeleted,
            });
        }

        const normalizedDescription = description.trim();
        const issues = validation.validateRequiredText({
            path: ["description"],
            value: normalizedDescription,
            maxLength: ProcedureDocumentDescriptionMaxLength,
        });

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        this._description = normalizedDescription;
        this._hasPendingRootChanges = true;
        return success();
    }

    public delete(): Result {
        if (this._status === ProcedureDocumentStatus.Deleted) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.procedureDocumentAlreadyDeleted,
            });
        }

        this._status = ProcedureDocumentStatus.Deleted;
        this._hasPendingRootChanges = true;
        return success();
    }

    public addVersion(documentId: string): Result {
        if (this.isDeleted) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.procedureDocumentDeleted,
            });
        }

        const entryResult = ProcedureDocumentEntry.create({
            procedureDocumentId: this._id,
            documentId,
        });
        if (!entryResult.isSuccess) {
            return entryResult;
        }

        const currentActive = this.activeEntry;
        if (currentActive) {
            currentActive.deactivate(new Date());
            this._updatedEntryIds.add(currentActive.id);
        }

        const newEntry = entryResult.value;
        this._entries.push(newEntry);
        this._addedEntryIds.add(newEntry.id);
        return success();
    }
}
