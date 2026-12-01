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
import { StringType } from "@/building-blocks/domain/string-type";
import { validation } from "@/building-blocks/domain/validation";
import { FolderAccess, type FolderAccessProps } from "./folder-access";
import { FolderType, isValidFolderType } from "./folder-type";

export const FolderNameMaxLength = StringType.Text100;

export interface FolderProps extends IAuditedEntity {
    readonly id: string;
    readonly name: string;
    readonly parentFolderId: string | null;
    readonly type: FolderType;
    readonly isPublic: boolean;
    readonly accesses?: readonly FolderAccessProps[];
}

export interface CreateFolderInput {
    readonly name: string;
    readonly parentFolderId: string | null;
    readonly type: FolderType;
    readonly organizationId?: string;
}

export class Folder extends AuditedEntityBase {
    private readonly _id: string;
    private _name: string;
    private readonly _parentFolderId: string | null;
    private readonly _type: FolderType;
    private _isPublic: boolean;
    private readonly _accesses: FolderAccess[];

    public constructor(props: FolderProps) {
        super(props);
        this._id = props.id;
        this._name = props.name;
        this._parentFolderId = props.parentFolderId;
        this._type = props.type;
        this._isPublic = props.isPublic;
        this._accesses = props.accesses?.map((a) => new FolderAccess(a)) ?? [];
    }

    public get id(): string {
        return this._id;
    }

    public get name(): string {
        return this._name;
    }

    public get parentFolderId(): string | null {
        return this._parentFolderId;
    }

    public get type(): FolderType {
        return this._type;
    }

    public get isPublic(): boolean {
        return this._isPublic;
    }

    public get accesses(): readonly FolderAccess[] {
        return this._accesses;
    }

    public static create(input: CreateFolderInput): Result<Folder> {
        const name = input.name.trim();
        const issues = [
            ...validateName(name),
            ...(!isValidFolderType(input.type)
                ? [
                      {
                          path: ["type"],
                          messageKeyword: validation.keywords.invalid,
                      },
                  ]
                : []),
            ...validateParentFolderId(input.parentFolderId),
            ...(input.type === FolderType.system
                ? validation.validateUuId({
                      path: ["organizationId"],
                      value: input.organizationId,
                      isRequired: true,
                  })
                : []),
        ];
        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        const id = createUuid();
        const folder = new Folder({
            id,
            name,
            parentFolderId: input.parentFolderId,
            type: input.type,
            isPublic: input.type === FolderType.system,
        });

        if (input.type === FolderType.system) {
            const accessResult = FolderAccess.create({
                folderId: id,
                organizationId: input.organizationId ?? "",
                accessGivenBy: null,
            });
            if (!accessResult.isSuccess) {
                return failure(accessResult.error);
            }
            folder._accesses.push(accessResult.value);
        }

        return success(folder);
    }

    public rename(name: string): Result {
        const normalizedName = name.trim();
        const issues = validateName(normalizedName);
        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }
        this._name = normalizedName;
        return success();
    }

    public setPublic(isPublic: boolean): Result {
        if (this.type === FolderType.system) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.contentLibrary.errors
                        .systemFolderVisibilityCannotBeChanged,
            });
        }

        this._isPublic = isPublic;
        return success();
    }

    public validateDelete(): Result {
        if (this.type === FolderType.system) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.contentLibrary.errors.systemFolderCannotBeDeleted,
            });
        }

        return success();
    }

    public grantAccess(
        organizationId: string,
        accessGivenBy: string | null,
    ): Result<FolderAccess> {
        if (this._type === FolderType.system) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.contentLibrary.errors
                        .systemFolderAccessCannotBeUpdated,
            });
        }

        if (this._accesses.some((a) => a.organizationId === organizationId)) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.contentLibrary.errors.folderAccessAlreadyGranted,
            });
        }

        const accessResult = FolderAccess.create({
            folderId: this._id,
            organizationId,
            accessGivenBy,
        });
        if (!accessResult.isSuccess) {
            return failure(accessResult.error);
        }
        this._accesses.push(accessResult.value);
        return success(accessResult.value);
    }

    public revokeAccess(organizationId: string): Result {
        if (this._type === FolderType.system) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.contentLibrary.errors
                        .systemFolderAccessCannotBeUpdated,
            });
        }

        const index = this._accesses.findIndex(
            (a) => a.organizationId === organizationId,
        );
        if (index === -1) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword:
                    keywords.contentLibrary.errors.folderAccessNotFound,
            });
        }
        this._accesses.splice(index, 1);
        return success();
    }
}

function validateName(name: string) {
    return validation.validateRequiredText({
        path: ["name"],
        value: name,
        maxLength: FolderNameMaxLength,
    });
}

function validateParentFolderId(parentFolderId: string | null) {
    return validation.validateUuId({
        path: ["parentFolderId"],
        value: parentFolderId ?? undefined,
        isRequired: false,
    });
}
