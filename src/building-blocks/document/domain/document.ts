import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "../../domain/audited-entity";
import { createUuid } from "../../domain/ids";
import {
    failure,
    failureKind,
    type Result,
    success,
    type ValidationIssue,
} from "../../domain/result";
import { StringType } from "../../domain/string-type";
import { validation } from "../../domain/validation";
import { DocumentDeletedEvent } from "./domain-events";

export const DocumentNameMaxLength = StringType.Text250;
export const DocumentCloudNameMaxLength = StringType.Text250;
export const DocumentBucketMaxLength = StringType.Text250;
export const DocumentContentTypeMaxLength = StringType.Text250;
export const DocumentExtensionMaxLength = StringType.Text10;
export const DocumentSha256HashBase64Length = 44;
export const DocumentMaxSizeBytes = 2_147_483_647;

const invalidDocumentKeyword = "str_core_documents_invalid";

export interface DocumentProps extends IAuditedEntity {
    readonly id: string;
    readonly name: string;
    readonly cloudName: string;
    readonly bucket: string;
    readonly contentType: string;
    readonly extension: string;
    readonly size: number;
    readonly sha256Hash: string;
    readonly scopeId: string | null;
}

export interface CreateDocumentInput {
    readonly id?: string;
    readonly name: string;
    readonly cloudName: string;
    readonly bucket: string;
    readonly contentType: string;
    readonly size: number;
    readonly sha256Hash: string;
    readonly scopeId?: string | null;
}

export interface DeleteDocumentResult {
    readonly domainEvents: readonly DocumentDeletedEvent[];
}

export class Document extends AuditedEntityBase {
    private readonly _id: string;
    private _name: string;
    private readonly _cloudName: string;
    private readonly _bucket: string;
    private readonly _contentType: string;
    private readonly _extension: string;
    private readonly _size: number;
    private readonly _sha256Hash: string;
    private readonly _scopeId: string | null;

    public constructor(props: DocumentProps) {
        super(props);
        this._id = props.id;
        this._name = props.name;
        this._cloudName = props.cloudName;
        this._bucket = props.bucket;
        this._contentType = props.contentType;
        this._extension = props.extension;
        this._size = props.size;
        this._sha256Hash = props.sha256Hash;
        this._scopeId = props.scopeId;
    }

    public get id(): string {
        return this._id;
    }

    public get name(): string {
        return this._name;
    }

    public get cloudName(): string {
        return this._cloudName;
    }

    public get bucket(): string {
        return this._bucket;
    }

    public get contentType(): string {
        return this._contentType;
    }

    public get extension(): string {
        return this._extension;
    }

    public get size(): number {
        return this._size;
    }

    public get sha256Hash(): string {
        return this._sha256Hash;
    }

    public get scopeId(): string | null {
        return this._scopeId;
    }

    public static create(input: CreateDocumentInput): Result<Document> {
        const id = input.id?.trim() || createUuid();
        const name = input.name.trim();
        const cloudName = input.cloudName.trim();
        const bucket = input.bucket.trim();
        const contentType = input.contentType.trim();
        const sha256Hash = input.sha256Hash.trim();
        const scopeId = input.scopeId?.trim() || null;
        const extension = extractDocumentExtension(name);
        const issues = [
            ...validation.validateUuId({
                path: ["id"],
                value: id,
                isRequired: true,
            }),
            ...validation.validateRequiredText({
                path: ["name"],
                value: name,
                maxLength: DocumentNameMaxLength,
            }),
            ...validateDocumentName(name),
            ...validation.validateRequiredText({
                path: ["cloudName"],
                value: cloudName,
                maxLength: DocumentCloudNameMaxLength,
            }),
            ...validation.validateRequiredText({
                path: ["bucket"],
                value: bucket,
                maxLength: DocumentBucketMaxLength,
            }),
            ...validation.validateRequiredText({
                path: ["contentType"],
                value: contentType,
                maxLength: DocumentContentTypeMaxLength,
            }),
            ...validation.validateNumber({
                path: ["size"],
                value: input.size,
                min: 1,
                max: DocumentMaxSizeBytes,
            }),
            ...validateDocumentExtension(extension),
            ...validation.validateSha256Hash({
                path: ["sha256Hash"],
                value: sha256Hash,
            }),
            ...validation.validateUuId({
                path: ["scopeId"],
                value: scopeId,
                isRequired: false,
            }),
        ];

        if (issues.length > 0 || !extension) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: invalidDocumentKeyword,
                issues,
            });
        }

        return success(
            new Document({
                id,
                name,
                cloudName,
                bucket,
                contentType,
                extension,
                size: input.size,
                sha256Hash,
                scopeId,
            }),
        );
    }

    public rename(baseName: string): Result {
        const normalizedBaseName = baseName.trim();
        const presenceIssues = validation.validatePresence({
            path: ["name"],
            value: normalizedBaseName,
        });

        if (presenceIssues.length > 0) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: invalidDocumentKeyword,
                issues: presenceIssues,
            });
        }

        const newName = `${normalizedBaseName}.${this._extension}`;
        const issues = [
            ...validation.validateMaxLength({
                path: ["name"],
                value: newName,
                maxLength: DocumentNameMaxLength,
            }),
            ...validateDocumentName(normalizedBaseName),
        ];

        if (issues.length > 0) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: invalidDocumentKeyword,
                issues,
            });
        }

        this._name = newName;
        return success();
    }

    public delete(): DeleteDocumentResult {
        return {
            domainEvents: [
                DocumentDeletedEvent.create({
                    documentId: this._id,
                    bucket: this._bucket,
                    cloudName: this._cloudName,
                }),
            ],
        };
    }
}

function extractDocumentExtension(name: string): string | null {
    const extensionSeparatorIndex = name.lastIndexOf(".");

    if (
        extensionSeparatorIndex <= 0 ||
        extensionSeparatorIndex === name.length - 1
    ) {
        return null;
    }

    return name.slice(extensionSeparatorIndex + 1).toLowerCase();
}

function validateDocumentName(name: string): readonly ValidationIssue[] {
    if (name.includes("/") || name.includes("\\") || name.endsWith(".")) {
        return [
            {
                path: ["name"],
                messageKeyword: invalidDocumentKeyword,
            },
        ];
    }

    return [];
}

function validateDocumentExtension(
    extension: string | null,
): readonly ValidationIssue[] {
    if (!extension) {
        return [
            {
                path: ["name"],
                messageKeyword: validation.keywords.required,
            },
        ];
    }

    if (
        extension.length > DocumentExtensionMaxLength ||
        extension.includes("/") ||
        extension.includes("\\")
    ) {
        return [
            {
                path: ["name"],
                messageKeyword: `${validation.keywords.maxLength}|max:${DocumentExtensionMaxLength}`,
            },
        ];
    }

    return [];
}
