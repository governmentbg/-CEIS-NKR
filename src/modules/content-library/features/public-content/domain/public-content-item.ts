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
import {
    validation,
    websiteUrlRegex,
} from "@/building-blocks/domain/validation";
import {
    type PageBackedPublicContentItemType,
    PublicContentItemType,
} from "./public-content-item-type";

export const PublicContentItemNameMaxLength = StringType.Text250;

export interface PublicContentItemProps extends IAuditedEntity {
    readonly id: string;
    readonly type: PublicContentItemType;
    readonly name: string;
    readonly isPublic: boolean;
    readonly externalUrl: string | null;
    readonly folderId: string | null;
    readonly fileEntryId: string | null;
    readonly pageId: string | null;
}

export type CreatePublicContentItemInput =
    | {
          readonly type: typeof PublicContentItemType.ExternalLink;
          readonly name: string;
          readonly isPublic: boolean;
          readonly externalUrl: string;
      }
    | {
          readonly type: typeof PublicContentItemType.InternalFolderLink;
          readonly name: string;
          readonly isPublic: boolean;
          readonly folderId: string;
      }
    | {
          readonly type: typeof PublicContentItemType.InternalFileLink;
          readonly name: string;
          readonly isPublic: boolean;
          readonly fileEntryId: string;
      }
    | {
          readonly type: PageBackedPublicContentItemType;
          readonly name: string;
          readonly isPublic: boolean;
          readonly pageId: string;
      };

export class PublicContentItem extends AuditedEntityBase {
    private readonly _id: string;
    private _type: PublicContentItemType;
    private _name: string;
    private _isPublic: boolean;
    private _externalUrl: string | null;
    private _folderId: string | null;
    private _fileEntryId: string | null;
    private readonly _pageId: string | null;

    public constructor(props: PublicContentItemProps) {
        super(props);
        this._id = props.id;
        this._type = props.type;
        this._name = props.name;
        this._isPublic = props.isPublic;
        this._externalUrl = props.externalUrl;
        this._folderId = props.folderId;
        this._fileEntryId = props.fileEntryId;
        this._pageId = props.pageId;
    }

    public get id(): string {
        return this._id;
    }

    public get type(): PublicContentItemType {
        return this._type;
    }

    public get name(): string {
        return this._name;
    }

    public get isPublic(): boolean {
        return this._isPublic;
    }

    public get externalUrl(): string | null {
        return this._externalUrl;
    }

    public get folderId(): string | null {
        return this._folderId;
    }

    public get fileEntryId(): string | null {
        return this._fileEntryId;
    }

    public get pageId(): string | null {
        return this._pageId;
    }

    public static create(
        input: CreatePublicContentItemInput,
    ): Result<PublicContentItem> {
        const name = input.name.trim();
        const issues = [
            ...validation.validateRequiredText({
                path: ["name"],
                value: name,
                maxLength: PublicContentItemNameMaxLength,
            }),
            ...validateReference(input),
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
            new PublicContentItem({
                id: createUuid(),
                type: input.type,
                name,
                isPublic: input.isPublic,
                externalUrl:
                    input.type === PublicContentItemType.ExternalLink
                        ? input.externalUrl.trim()
                        : null,
                folderId:
                    input.type === PublicContentItemType.InternalFolderLink
                        ? input.folderId
                        : null,
                fileEntryId:
                    input.type === PublicContentItemType.InternalFileLink
                        ? input.fileEntryId
                        : null,
                pageId:
                    input.type === PublicContentItemType.Page ||
                    input.type === PublicContentItemType.ReferencePage
                        ? input.pageId
                        : null,
            }),
        );
    }

    public rename(name: string): Result {
        const normalizedName = name.trim();
        const issues = validation.validateRequiredText({
            path: ["name"],
            value: normalizedName,
            maxLength: PublicContentItemNameMaxLength,
        });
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
        this._isPublic = isPublic;
        return success();
    }

    public updateExternalLink(input: {
        readonly name: string;
        readonly externalUrl: string;
        readonly isPublic: boolean;
    }): Result {
        if (this._type !== PublicContentItemType.ExternalLink) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.contentLibrary.errors.externalLinkTypeMismatch,
            });
        }

        const name = input.name.trim();
        const externalUrl = input.externalUrl.trim();
        const issues = [
            ...validation.validateRequiredText({
                path: ["name"],
                value: name,
                maxLength: PublicContentItemNameMaxLength,
            }),
            ...validateExternalUrl(externalUrl),
        ];
        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        this._name = name;
        this._externalUrl = externalUrl;
        this._isPublic = input.isPublic;
        return success();
    }

    public updateInternalLink(
        input:
            | {
                  readonly name: string;
                  readonly isPublic: boolean;
                  readonly folderId: string;
              }
            | {
                  readonly name: string;
                  readonly isPublic: boolean;
                  readonly fileEntryId: string;
              },
    ): Result {
        if (
            this._type !== PublicContentItemType.InternalFolderLink &&
            this._type !== PublicContentItemType.InternalFileLink
        ) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.contentLibrary.errors.internalLinkTypeMismatch,
            });
        }

        const name = input.name.trim();
        const issues = [
            ...validation.validateRequiredText({
                path: ["name"],
                value: name,
                maxLength: PublicContentItemNameMaxLength,
            }),
            ...("folderId" in input
                ? validation.validateUuId({
                      path: ["folderId"],
                      value: input.folderId,
                      isRequired: true,
                  })
                : validation.validateUuId({
                      path: ["fileEntryId"],
                      value: input.fileEntryId,
                      isRequired: true,
                  })),
        ];
        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        this._name = name;
        this._isPublic = input.isPublic;
        if ("folderId" in input) {
            this._type = PublicContentItemType.InternalFolderLink;
            this._folderId = input.folderId;
            this._fileEntryId = null;
        } else {
            this._type = PublicContentItemType.InternalFileLink;
            this._fileEntryId = input.fileEntryId;
            this._folderId = null;
        }
        return success();
    }
}

function validateExternalUrl(externalUrl: string): readonly ValidationIssue[] {
    return validation.validateRegex({
        path: ["externalUrl"],
        value: externalUrl,
        regex: websiteUrlRegex,
        messageKeyword: validation.keywords.invalidUrl,
        isRequired: true,
    });
}

function validateReference(
    input: CreatePublicContentItemInput,
): readonly ValidationIssue[] {
    switch (input.type) {
        case PublicContentItemType.ExternalLink:
            return validateExternalUrl(input.externalUrl.trim());
        case PublicContentItemType.InternalFolderLink:
            return validation.validateUuId({
                path: ["folderId"],
                value: input.folderId,
                isRequired: true,
            });
        case PublicContentItemType.InternalFileLink:
            return validation.validateUuId({
                path: ["fileEntryId"],
                value: input.fileEntryId,
                isRequired: true,
            });
        case PublicContentItemType.Page:
        case PublicContentItemType.ReferencePage:
            return validation.validateUuId({
                path: ["pageId"],
                value: input.pageId,
                isRequired: true,
            });
    }
}
