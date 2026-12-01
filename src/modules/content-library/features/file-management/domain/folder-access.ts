import { createUuid } from "@/building-blocks/domain/ids";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { validation } from "@/building-blocks/domain/validation";

export interface FolderAccessProps {
    readonly id: string;
    readonly folderId: string;
    readonly organizationId: string;
    readonly accessGivenBy: string | null;
    readonly accessGivenAt: Date;
}

export interface CreateFolderAccessInput {
    readonly folderId: string;
    readonly organizationId: string;
    readonly accessGivenBy: string | null;
}

export class FolderAccess {
    private readonly _id: string;
    private readonly _folderId: string;
    private readonly _organizationId: string;
    private readonly _accessGivenBy: string | null;
    private readonly _accessGivenAt: Date;

    public constructor(props: FolderAccessProps) {
        this._id = props.id;
        this._folderId = props.folderId;
        this._organizationId = props.organizationId;
        this._accessGivenBy = props.accessGivenBy;
        this._accessGivenAt = new Date(props.accessGivenAt.getTime());
    }

    public get id(): string {
        return this._id;
    }

    public get folderId(): string {
        return this._folderId;
    }

    public get organizationId(): string {
        return this._organizationId;
    }

    public get accessGivenBy(): string | null {
        return this._accessGivenBy;
    }

    public get accessGivenAt(): Date {
        return new Date(this._accessGivenAt.getTime());
    }

    public static create(input: CreateFolderAccessInput): Result<FolderAccess> {
        const issues = [
            ...validation.validateUuId({
                path: ["folderId"],
                value: input.folderId,
                isRequired: true,
            }),
            ...validation.validateUuId({
                path: ["organizationId"],
                value: input.organizationId,
                isRequired: true,
            }),
            ...validation.validateUuId({
                path: ["accessGivenBy"],
                value: input.accessGivenBy,
                isRequired: false,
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
            new FolderAccess({
                id: createUuid(),
                folderId: input.folderId,
                organizationId: input.organizationId,
                accessGivenBy: input.accessGivenBy,
                accessGivenAt: new Date(),
            }),
        );
    }
}
