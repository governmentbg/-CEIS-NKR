import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import { splitFileName } from "@/building-blocks/domain/file-name";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { StringType } from "@/building-blocks/domain/string-type";
import { validation } from "@/building-blocks/domain/validation";

export const FileEntryNameMaxLength = StringType.Text250;

export interface FileEntryProps extends IAuditedEntity {
    readonly id: string;
    readonly documentId: string;
    readonly name: string;
    readonly parentFolderId: string;
    readonly isPublic: boolean;
}

export interface CreateFileEntryInput {
    readonly documentId: string;
    readonly name: string;
    readonly parentFolderId: string;
}

export class FileEntry extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _documentId: string;
    private _name: string;
    private readonly _parentFolderId: string;
    private _isPublic: boolean;

    public constructor(props: FileEntryProps) {
        super(props);
        this._id = props.id;
        this._documentId = props.documentId;
        this._name = props.name;
        this._parentFolderId = props.parentFolderId;
        this._isPublic = props.isPublic;
    }

    public get id(): string {
        return this._id;
    }

    public get documentId(): string {
        return this._documentId;
    }

    public get name(): string {
        return this._name;
    }

    public get parentFolderId(): string {
        return this._parentFolderId;
    }

    public get isPublic(): boolean {
        return this._isPublic;
    }

    public static create(input: CreateFileEntryInput): Result<FileEntry> {
        const name = input.name.trim();
        const issues = [
            ...validation.validateUuId({
                path: ["documentId"],
                value: input.documentId,
                isRequired: true,
            }),
            ...validation.validateRequiredText({
                path: ["name"],
                value: name,
                maxLength: FileEntryNameMaxLength,
            }),
            ...validation.validateUuId({
                path: ["parentFolderId"],
                value: input.parentFolderId,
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
            new FileEntry({
                id: createUuid(),
                documentId: input.documentId,
                name,
                parentFolderId: input.parentFolderId,
                isPublic: false,
            }),
        );
    }

    public rename(baseName: string): Result {
        const normalizedBaseName = baseName.trim();
        const presenceIssues = validation.validatePresence({
            path: ["name"],
            value: normalizedBaseName,
        });
        const [firstPresenceIssue] = presenceIssues;
        if (firstPresenceIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstPresenceIssue.messageKeyword,
                issues: presenceIssues,
            });
        }
        const currentExtension = splitFileName(this._name).extension;
        const newName = currentExtension
            ? `${normalizedBaseName}.${currentExtension}`
            : normalizedBaseName;
        const lengthIssues = validation.validateMaxLength({
            path: ["name"],
            value: newName,
            maxLength: FileEntryNameMaxLength,
        });
        const [firstLengthIssue] = lengthIssues;
        if (firstLengthIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstLengthIssue.messageKeyword,
                issues: lengthIssues,
            });
        }
        this._name = newName;
        return success();
    }

    public setPublic(isPublic: boolean): Result {
        this._isPublic = isPublic;
        return success();
    }
}
