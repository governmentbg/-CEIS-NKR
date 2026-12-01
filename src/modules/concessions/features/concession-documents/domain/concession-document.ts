import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import type { ConcessionLaw } from "@/building-blocks/domain/concession-law";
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
    ConcessionDocumentEntry,
    type ConcessionDocumentEntryProps,
} from "./concession-document-entry";
import { ConcessionDocumentStatus } from "./concession-document-status";
import {
    type ConcessionDocumentType,
    getConcessionDocumentTypeConfig,
    isValidConcessionDocumentType,
} from "./concession-document-type";

export const ConcessionDocumentDescriptionMaxLength = StringType.Text250;

export interface ConcessionDocumentProps extends IAuditedEntity {
    readonly id: string;
    readonly concessionId: string;
    readonly type: ConcessionDocumentType;
    readonly description: string;
    readonly isPublic: boolean;
    readonly status: ConcessionDocumentStatus;
    readonly sourceConcessionDocumentId: string | null;
    readonly entries: ConcessionDocumentEntryProps[];
}

export interface CreateConcessionDocumentInput {
    readonly concessionId: string;
    // The law the owning concession rests on. It decides which types may be
    // attached at all, so an inapplicable combination cannot be constructed.
    readonly law: ConcessionLaw;
    readonly type: ConcessionDocumentType;
    readonly description: string;
    readonly documentId: string;
}

export class ConcessionDocument extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _concessionId: string;
    private readonly _type: ConcessionDocumentType;
    private _description: string;
    private _isPublic: boolean;
    private _status: ConcessionDocumentStatus;
    private readonly _sourceConcessionDocumentId: string | null;
    private readonly _entries: ConcessionDocumentEntry[];

    private _isPersisted: boolean;
    private _hasPendingRootChanges: boolean;
    private readonly _addedEntryIds: Set<string>;
    private readonly _updatedEntryIds: Set<string>;

    public constructor(props: ConcessionDocumentProps) {
        super(props);
        this._id = props.id;
        this._concessionId = props.concessionId;
        this._type = props.type;
        this._description = props.description;
        this._isPublic = props.isPublic;
        this._status = props.status;
        this._sourceConcessionDocumentId = props.sourceConcessionDocumentId;
        this._entries = props.entries.map(
            (entry) => new ConcessionDocumentEntry(entry),
        );

        this._isPersisted = true;
        this._hasPendingRootChanges = false;
        this._addedEntryIds = new Set();
        this._updatedEntryIds = new Set();
    }

    public get id(): string {
        return this._id;
    }

    public get concessionId(): string {
        return this._concessionId;
    }

    public get type(): ConcessionDocumentType {
        return this._type;
    }

    public get description(): string {
        return this._description;
    }

    public get isPublic(): boolean {
        return this._isPublic;
    }

    public get status(): ConcessionDocumentStatus {
        return this._status;
    }

    public get sourceConcessionDocumentId(): string | null {
        return this._sourceConcessionDocumentId;
    }

    public get isDeleted(): boolean {
        return this._status === ConcessionDocumentStatus.Deleted;
    }

    public get entries(): readonly ConcessionDocumentEntry[] {
        return [...this._entries];
    }

    public get activeEntry(): ConcessionDocumentEntry | null {
        return this._entries.find((entry) => entry.isActive) ?? null;
    }

    public get isPersisted(): boolean {
        return this._isPersisted;
    }

    public get hasPendingRootChanges(): boolean {
        return this._hasPendingRootChanges;
    }

    public get addedEntries(): readonly ConcessionDocumentEntry[] {
        return this._entries.filter((entry) =>
            this._addedEntryIds.has(entry.id),
        );
    }

    public get updatedEntries(): readonly ConcessionDocumentEntry[] {
        return this._entries.filter((entry) =>
            this._updatedEntryIds.has(entry.id),
        );
    }

    public static create(
        input: CreateConcessionDocumentInput,
    ): Result<ConcessionDocument> {
        const description = input.description.trim();
        const issues: ValidationIssue[] = [
            ...validation.validateUuId({
                path: ["concessionId"],
                value: input.concessionId,
                isRequired: true,
            }),
            ...validation.validateRequiredText({
                path: ["description"],
                value: description,
                maxLength: ConcessionDocumentDescriptionMaxLength,
            }),
        ];

        if (!isValidConcessionDocumentType(input.type)) {
            issues.push({
                path: ["type"],
                messageKeyword: validation.keywords.invalid,
            });
        } else if (
            !getConcessionDocumentTypeConfig(input.law, input.type).isApplicable
        ) {
            issues.push({
                path: ["type"],
                messageKeyword:
                    keywords.concessions.errors.documentTypeNotApplicableForLaw,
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

        const concessionDocument = new ConcessionDocument({
            id: createUuid(),
            concessionId: input.concessionId,
            type: input.type,
            description,
            isPublic: true,
            status: ConcessionDocumentStatus.Active,
            sourceConcessionDocumentId: null,
            entries: [],
        });
        concessionDocument._isPersisted = false;

        const versionResult = concessionDocument.addVersion(input.documentId);
        if (!versionResult.isSuccess) {
            return versionResult;
        }

        return success(concessionDocument);
    }

    // The unpersisted copy of this document that an amendment starts from: same
    // type, description, visibility and shared document blob, status reset to
    // Active, and a back-reference to this document plus its active entry so
    // apply-back can match copy to source. Only the active entry is copied — the
    // immutable version history stays on the original; the amendment needs only
    // the current version as its baseline. Guards its own state: a deleted
    // document, one without an active entry, or one that is itself an amendment
    // copy cannot be copied — only a document on an original concession is a
    // valid copy source, so the back-reference chain stays one link long.
    public copyForAmendment(
        amendmentConcessionId: string,
    ): Result<ConcessionDocument> {
        if (this.isDeleted) {
            return failure({
                kind: failureKind.state,
                messageKeyword: keywords.concessions.errors.documentDeleted,
            });
        }

        if (this._sourceConcessionDocumentId !== null) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.concessions.errors.documentAlreadyAmendmentCopy,
            });
        }

        const activeEntry = this.activeEntry;
        if (!activeEntry) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.concessions.errors.documentEntryNotFound,
            });
        }

        const copy = new ConcessionDocument({
            id: createUuid(),
            concessionId: amendmentConcessionId,
            type: this._type,
            description: this._description,
            isPublic: this._isPublic,
            status: ConcessionDocumentStatus.Active,
            sourceConcessionDocumentId: this._id,
            entries: [],
        });
        copy._isPersisted = false;

        const copiedEntryResult = activeEntry.copyForAmendment(copy._id);
        if (!copiedEntryResult.isSuccess) {
            return copiedEntryResult;
        }

        const copiedEntry = copiedEntryResult.value;
        copy._entries.push(copiedEntry);
        copy._addedEntryIds.add(copiedEntry.id);

        return success(copy);
    }

    // Applies an amendment copy of this document back onto this original, in
    // place, during apply-back. The copy's root fields (description, visibility,
    // deletion) overwrite this original's, and its entries are reconciled: a copy
    // entry carrying a source back-reference syncs the matching original entry's
    // version state, while a version added inside the amendment (no source) is
    // promoted to a fresh entry on this original. This original keeps its id and
    // the version history the amendment never touched; the merged copy is deleted
    // separately. The caller pairs copy to original by sourceConcessionDocumentId,
    // so the copy always targets this document.
    public applyAmendmentCopy(copy: ConcessionDocument): Result {
        this._description = copy._description;
        this._isPublic = copy._isPublic;
        this._status = copy._status;
        this._hasPendingRootChanges = true;

        for (const copyEntry of copy._entries) {
            const sourceEntryId = copyEntry.sourceConcessionDocumentEntryId;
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
                        keywords.concessions.errors.documentEntryNotFound,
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
                messageKeyword: keywords.concessions.errors.documentDeleted,
            });
        }

        const normalizedDescription = description.trim();
        const issues = validation.validateRequiredText({
            path: ["description"],
            value: normalizedDescription,
            maxLength: ConcessionDocumentDescriptionMaxLength,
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
        if (this.isDeleted) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.concessions.errors.documentAlreadyDeleted,
            });
        }

        this._status = ConcessionDocumentStatus.Deleted;
        this._hasPendingRootChanges = true;
        return success();
    }

    public addVersion(documentId: string): Result {
        if (this.isDeleted) {
            return failure({
                kind: failureKind.state,
                messageKeyword: keywords.concessions.errors.documentDeleted,
            });
        }

        const entryResult = ConcessionDocumentEntry.create({
            concessionDocumentId: this._id,
            documentId,
        });
        if (!entryResult.isSuccess) {
            return entryResult;
        }

        const currentActive = this.activeEntry;
        if (currentActive) {
            currentActive.deactivate(new Date());
            if (!this._addedEntryIds.has(currentActive.id)) {
                this._updatedEntryIds.add(currentActive.id);
            }
        }

        const newEntry = entryResult.value;
        this._entries.push(newEntry);
        this._addedEntryIds.add(newEntry.id);
        return success();
    }

    // Called by the repository once every write of this aggregate succeeded, so
    // a second save neither repeats an insert nor updates a row that is no
    // longer pending.
    public markPersisted(): void {
        this._isPersisted = true;
        this._hasPendingRootChanges = false;
        this._addedEntryIds.clear();
        this._updatedEntryIds.clear();
    }
}
