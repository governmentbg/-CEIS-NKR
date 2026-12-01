import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { Readable } from "node:stream";
import { str } from "../../application/localization/keywords";
import { createUuid } from "../../domain/ids";
import {
    failure,
    failureKind,
    type Result,
    success,
    type ValidationIssue,
} from "../../domain/result";
import { validation } from "../../domain/validation";
import {
    type BlobBucket,
    blobBuckets,
    getBlobClient,
} from "../../infrastructure/blob-storage";
import { executeInTransaction } from "../../infrastructure/database";
import { queuedDomainEventDispatcher } from "../../infrastructure/domain-events";
import {
    environmentVariableNames,
    getRequiredEnvironmentValue,
} from "../../infrastructure/environment";
import { type CreateDocumentInput, Document } from "../domain/document";
import {
    DocumentFileMaxSizeBytes,
    DocumentImageMaxSizeBytes,
    isAllowedDocumentArchiveContentType,
    isAllowedDocumentFileContentType,
    isAllowedDocumentImageContentType,
} from "../domain/document-content";
import { documentRepository } from "../infrastructure/document-repository";
import { buildContentDispositionHeader } from "./build-content-disposition-header";

export type DocumentUploadValidationPayload = {
    readonly bucket: string;
    readonly cloudName: string;
    readonly contentType: string;
    readonly documentId: string;
    readonly name: string;
    readonly ownerId: string;
    readonly scopeId: string | null;
    readonly sha256Hash: string;
    readonly size: number;
};

export type CreateValidatedDocumentInput = CreateDocumentInput & {
    readonly ownerId: string;
    readonly uploadValidation: string;
};

export type CreateGeneratedDocumentInput = {
    readonly body: Buffer;
    readonly name: string;
    readonly contentType: string;
    readonly scopeId: string | null;
};

export type CreatePresignedDocumentUploadUrlInput = {
    readonly contentType: string;
    readonly isPrivate: boolean;
    readonly name: string;
    readonly ownerId: string;
    readonly scopeId: string | null;
    readonly sha256Hash: string;
    readonly size: number;
};

export type CreatePresignedDocumentUploadUrlResult = {
    readonly document: {
        readonly bucket: string;
        readonly cloudName: string;
        readonly contentType: string;
        readonly id: string;
        readonly name: string;
        readonly scopeId: string | null;
        readonly sha256Hash: string;
        readonly size: number;
    };
    readonly uploadUrl: string;
    readonly uploadValidation: string;
};

export type CreatePresignedDocumentDownloadUrlResult = {
    readonly url: string;
};

export type CreateDocumentReadStreamResult = {
    readonly stream: Readable;
};

export const documentService = {
    async createPresignedUploadUrl(
        input: CreatePresignedDocumentUploadUrlInput,
    ): Promise<Result<CreatePresignedDocumentUploadUrlResult>> {
        return await createPresignedUploadUrl(input);
    },

    async createPresignedDownloadUrl(
        documentId: string,
    ): Promise<Result<CreatePresignedDocumentDownloadUrlResult>> {
        return await createPresignedDownloadUrl(documentId);
    },

    async createReadStream(
        documentId: string,
    ): Promise<Result<CreateDocumentReadStreamResult>> {
        return await createReadStream(documentId);
    },

    async getScopeId(documentId: string): Promise<Result<string | null>> {
        const document = await documentRepository.findById(documentId);

        if (!document) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.core.documents.invalid,
                resource: "document",
            });
        }

        return success(document.scopeId);
    },

    async findIdsByScopeId(
        scopeId: string,
        olderThan?: Date,
    ): Promise<string[]> {
        return documentRepository.findIdsByScopeId(scopeId, olderThan);
    },

    async findSizesByIds(
        documentIds: readonly string[],
    ): Promise<Map<string, number>> {
        return documentRepository.findSizesByIds(documentIds);
    },

    async findNameAndScopeById(
        documentId: string,
    ): Promise<{ name: string; scopeId: string | null } | null> {
        return documentRepository.findNameAndScopeById(documentId);
    },

    async createUploadedDocument(
        input: CreateValidatedDocumentInput,
    ): Promise<Result<{ readonly documentId: string }>> {
        const documentResult = Document.create(input);

        if (!documentResult.isSuccess) {
            return documentResult;
        }

        const validationResult = validateUploadValidation(
            toValidationPayload(input),
            input.uploadValidation,
        );

        if (!validationResult.isSuccess) {
            return validationResult;
        }

        await documentRepository.create(documentResult.value);

        return success({
            documentId: documentResult.value.id,
        });
    },

    async createGeneratedDocument(
        input: CreateGeneratedDocumentInput,
    ): Promise<Result<{ readonly documentId: string }>> {
        return await createGeneratedDocument(input);
    },

    async validateForAttach({
        documentId,
        scopeId,
    }: {
        readonly documentId: string;
        readonly scopeId: string | null;
    }): Promise<Result<Document>> {
        const document = await documentRepository.findById(documentId);

        if (!document) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.core.documents.invalid,
                resource: "document",
            });
        }

        if (document.scopeId !== scopeId) {
            return failure({
                kind: failureKind.state,
                messageKeyword: str.core.documents.invalid,
            });
        }

        return success(document);
    },

    // Deletes the document row and dispatches a domain event carrying the
    // blob's bucket/cloudName so a separate handler deletes it after this
    // transaction commits. Owns its own transaction (executeInTransaction
    // joins one if the caller already has one open) so the record delete and
    // the event dispatch always commit or roll back together - a caller can
    // never end up with the row gone but the durable cleanup event lost.
    async deleteById(documentId: string): Promise<void> {
        const document = await documentRepository.findById(documentId);

        if (!document) {
            return;
        }

        const { domainEvents } = document.delete();

        await executeInTransaction(async () => {
            await documentRepository.delete(document);
            await queuedDomainEventDispatcher.dispatchMany(domainEvents);
        });
    },

    async rename(documentId: string, name: string): Promise<Result<Document>> {
        const document = await documentRepository.findById(documentId);

        if (!document) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.core.documents.invalid,
                resource: "document",
            });
        }

        const renameResult = document.rename(name);

        if (!renameResult.isSuccess) {
            return renameResult;
        }

        await documentRepository.updateName(document.id, document.name);
        return success(document);
    },

    getPublicDocumentUrl(document: Document): string {
        return getPublicDocumentUrl(document);
    },
};

async function createGeneratedDocument(
    input: CreateGeneratedDocumentInput,
): Promise<Result<{ readonly documentId: string }>> {
    const cloudName = createUuid();
    const putResult = await getBlobClient().putObject({
        body: input.body,
        bucket: blobBuckets.private,
        contentLength: input.body.byteLength,
        contentType: input.contentType,
        key: cloudName,
    });

    const documentResult = Document.create({
        name: input.name,
        cloudName,
        bucket: putResult.bucketName,
        contentType: input.contentType,
        size: putResult.size,
        sha256Hash: createHash("sha256").update(input.body).digest("base64"),
        scopeId: input.scopeId,
    });

    if (!documentResult.isSuccess) {
        return documentResult;
    }

    await executeInTransaction(async () => {
        await documentRepository.create(documentResult.value);
    });

    return success({ documentId: documentResult.value.id });
}

async function createPresignedUploadUrl(
    input: CreatePresignedDocumentUploadUrlInput,
): Promise<Result<CreatePresignedDocumentUploadUrlResult>> {
    const documentId = createUuid();
    const cloudName = createUuid();
    const bucket: BlobBucket = input.isPrivate
        ? blobBuckets.private
        : blobBuckets.public;
    const normalizedInput = {
        bucket,
        cloudName,
        contentType: input.contentType.trim().toLowerCase(),
        id: documentId,
        name: input.name.trim(),
        ownerId: input.ownerId.trim(),
        scopeId: input.scopeId?.trim() || null,
        sha256Hash: input.sha256Hash.trim(),
        size: input.size,
    };
    const issues = validatePresignedUploadUrlInput(normalizedInput);

    if (issues.length > 0) {
        return failure({
            kind: failureKind.validation,
            messageKeyword: str.core.documents.invalid,
            issues,
        });
    }

    const uploadUrl = await getBlobClient().createPresignedUploadUrl({
        bucket: normalizedInput.bucket,
        cacheControl: "public, max-age=31536000, immutable",
        checksumSha256: normalizedInput.sha256Hash,
        contentType: normalizedInput.contentType,
        key: normalizedInput.cloudName,
    });
    const document = {
        bucket: uploadUrl.bucketName,
        cloudName: normalizedInput.cloudName,
        contentType: normalizedInput.contentType,
        id: normalizedInput.id,
        name: normalizedInput.name,
        scopeId: normalizedInput.scopeId,
        sha256Hash: normalizedInput.sha256Hash,
        size: normalizedInput.size,
    };

    return success({
        document,
        uploadUrl: uploadUrl.url,
        uploadValidation: createUploadValidation({
            bucket: document.bucket,
            cloudName: document.cloudName,
            contentType: document.contentType,
            documentId: document.id,
            name: document.name,
            ownerId: normalizedInput.ownerId,
            scopeId: document.scopeId,
            sha256Hash: document.sha256Hash,
            size: document.size,
        }),
    });
}

async function createPresignedDownloadUrl(
    documentId: string,
): Promise<Result<CreatePresignedDocumentDownloadUrlResult>> {
    const document = await documentRepository.findById(documentId);

    if (!document) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.core.documents.invalid,
            resource: "document",
        });
    }

    const url = await getBlobClient().createPresignedDownloadUrl({
        bucket: { name: document.bucket },
        key: document.cloudName,
        responseContentDisposition: buildContentDispositionHeader(
            document.name,
        ),
        responseContentType: document.contentType,
    });

    return success({ url });
}

async function createReadStream(
    documentId: string,
): Promise<Result<CreateDocumentReadStreamResult>> {
    const document = await documentRepository.findById(documentId);

    if (!document) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.core.documents.invalid,
            resource: "document",
        });
    }

    const { body } = await getBlobClient().getObject({
        bucket: { name: document.bucket },
        key: document.cloudName,
    });

    return success({ stream: body });
}

function createUploadValidation(
    payload: DocumentUploadValidationPayload,
): string {
    return createHmac("sha256", getUploadValidationSecret())
        .update(toCanonicalPayload(payload), "utf8")
        .digest("base64url");
}

function validateUploadValidation(
    payload: DocumentUploadValidationPayload,
    uploadValidation: string,
): Result {
    const expectedValidation = createUploadValidation(payload);

    if (!areEqual(expectedValidation, uploadValidation)) {
        return failure({
            kind: failureKind.validation,
            messageKeyword: str.core.documents.invalid,
        });
    }

    return success();
}

function toValidationPayload(
    input: CreateValidatedDocumentInput,
): DocumentUploadValidationPayload {
    return {
        bucket: input.bucket,
        cloudName: input.cloudName,
        contentType: input.contentType,
        documentId: input.id ?? "",
        name: input.name,
        ownerId: input.ownerId,
        scopeId: input.scopeId ?? null,
        sha256Hash: input.sha256Hash,
        size: input.size,
    };
}

function toCanonicalPayload(payload: DocumentUploadValidationPayload): string {
    return JSON.stringify({
        bucket: payload.bucket,
        cloudName: payload.cloudName,
        contentType: payload.contentType,
        documentId: payload.documentId,
        name: payload.name,
        ownerId: payload.ownerId,
        scopeId: payload.scopeId,
        sha256Hash: payload.sha256Hash,
        size: payload.size,
    });
}

function areEqual(left: string, right: string): boolean {
    const leftBuffer = Buffer.from(left, "utf8");
    const rightBuffer = Buffer.from(right, "utf8");

    return (
        leftBuffer.byteLength === rightBuffer.byteLength &&
        timingSafeEqual(leftBuffer, rightBuffer)
    );
}

function getUploadValidationSecret(): string {
    return getRequiredEnvironmentValue(
        environmentVariableNames.blobUploadValidationSecret,
    );
}

function getPublicDocumentUrl(document: Document): string {
    return getBlobClient().getPublicObjectUrl({
        key: document.cloudName,
    });
}

function validatePresignedUploadUrlInput({
    contentType,
    size,
}: {
    contentType: string;
    size: number;
}): readonly ValidationIssue[] {
    return [
        ...validateContentType(contentType),
        ...validation.validateNumber({
            path: ["size"],
            value: size,
            min: 1,
            max: getMaxSizeBytes(contentType),
        }),
    ];
}

function validateContentType(contentType: string): readonly ValidationIssue[] {
    if (
        !isAllowedDocumentImageContentType(contentType) &&
        !isAllowedDocumentFileOrArchiveContentType(contentType)
    ) {
        return [
            {
                path: ["contentType"],
                messageKeyword: str.core.documents.invalid,
            },
        ];
    }

    return [];
}

function getMaxSizeBytes(contentType: string): number {
    if (isAllowedDocumentImageContentType(contentType)) {
        return DocumentImageMaxSizeBytes;
    }

    return DocumentFileMaxSizeBytes;
}

function isAllowedDocumentFileOrArchiveContentType(
    contentType: string,
): boolean {
    return (
        isAllowedDocumentFileContentType(contentType) ||
        isAllowedDocumentArchiveContentType(contentType)
    );
}
