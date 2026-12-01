import { createUuid } from "@/building-blocks/domain/ids";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { validation } from "@/building-blocks/domain/validation";

export interface ConcedentRootFolderEntryProps {
    readonly id: string;
    readonly concedentRootFoldersId: string;
    readonly folderId: string;
}

export interface CreateConcedentRootFolderEntryInput {
    readonly concedentRootFoldersId: string;
    readonly folderId: string;
}

export class ConcedentRootFolderEntry {
    private readonly _id: string;
    private readonly _concedentRootFoldersId: string;
    private readonly _folderId: string;

    public constructor(props: ConcedentRootFolderEntryProps) {
        this._id = props.id;
        this._concedentRootFoldersId = props.concedentRootFoldersId;
        this._folderId = props.folderId;
    }

    public get id(): string {
        return this._id;
    }

    public get concedentRootFoldersId(): string {
        return this._concedentRootFoldersId;
    }

    public get folderId(): string {
        return this._folderId;
    }

    public static create(
        input: CreateConcedentRootFolderEntryInput,
    ): Result<ConcedentRootFolderEntry> {
        const issues = [
            ...validation.validateUuId({
                path: ["concedentRootFoldersId"],
                value: input.concedentRootFoldersId,
                isRequired: true,
            }),
            ...validation.validateUuId({
                path: ["folderId"],
                value: input.folderId,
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
            new ConcedentRootFolderEntry({
                id: createUuid(),
                concedentRootFoldersId: input.concedentRootFoldersId,
                folderId: input.folderId,
            }),
        );
    }
}
