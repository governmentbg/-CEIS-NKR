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
} from "@/building-blocks/domain/result";
import { validation } from "@/building-blocks/domain/validation";
import {
    ConcedentRootFolderEntry,
    type ConcedentRootFolderEntryProps,
} from "./concedent-root-folder-entry";

export interface ConcedentRootFoldersProps extends IAuditedEntity {
    readonly id: string;
    readonly concedentOrganizationId: string;
    readonly entries: readonly ConcedentRootFolderEntryProps[];
}

export interface CreateConcedentRootFoldersInput {
    readonly concedentOrganizationId: string;
    readonly folderIds: readonly string[];
}

export class ConcedentRootFolders extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _concedentOrganizationId: string;
    private readonly _entries: ConcedentRootFolderEntry[];

    public constructor(props: ConcedentRootFoldersProps) {
        super(props);
        this._id = props.id;
        this._concedentOrganizationId = props.concedentOrganizationId;
        this._entries =
            props.entries?.map((e) => new ConcedentRootFolderEntry(e)) ?? [];
    }

    public get id(): string {
        return this._id;
    }

    public get concedentOrganizationId(): string {
        return this._concedentOrganizationId;
    }

    public get entries(): readonly ConcedentRootFolderEntry[] {
        return this._entries;
    }

    public static create(
        input: CreateConcedentRootFoldersInput,
    ): Result<ConcedentRootFolders> {
        const orgIssues = validation.validateUuId({
            path: ["concedentOrganizationId"],
            value: input.concedentOrganizationId,
            isRequired: true,
        });

        const [firstOrgIssue] = orgIssues;
        if (firstOrgIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstOrgIssue.messageKeyword,
                issues: orgIssues,
            });
        }

        const id = createUuid();
        const entries: ConcedentRootFolderEntry[] = [];
        for (const folderId of input.folderIds) {
            if (entries.some((entry) => entry.folderId === folderId)) {
                return failure({
                    kind: failureKind.state,
                    messageKeyword:
                        keywords.contentLibrary.errors
                            .folderAlreadyIsConcedentRoot,
                });
            }

            const entryResult = ConcedentRootFolderEntry.create({
                concedentRootFoldersId: id,
                folderId,
            });

            if (!entryResult.isSuccess) {
                return failure(entryResult.error);
            }

            entries.push(entryResult.value);
        }

        return success(
            new ConcedentRootFolders({
                id: id,
                concedentOrganizationId: input.concedentOrganizationId,
                entries: entries,
            }),
        );
    }

    public addFolder(folderId: string): Result<ConcedentRootFolderEntry> {
        const result = ConcedentRootFolderEntry.create({
            concedentRootFoldersId: this._id,
            folderId,
        });
        if (!result.isSuccess) return failure(result.error);

        if (this._entries.some((e) => e.folderId === folderId)) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.contentLibrary.errors.folderAlreadyIsConcedentRoot,
            });
        }

        this._entries.push(result.value);
        return success(result.value);
    }

    public removeFolder(folderId: string): Result {
        const issues = validation.validateUuId({
            path: ["folderId"],
            value: folderId,
            isRequired: true,
        });
        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        const index = this._entries.findIndex((e) => e.folderId === folderId);
        if (index === -1) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword:
                    keywords.contentLibrary.errors.folderIsNotConcedentRoot,
            });
        }

        this._entries.splice(index, 1);
        return success();
    }
}
