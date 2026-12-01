import { describe, expect, it } from "vitest";

import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    signInAsSeededSystemAdministrator,
    signOut,
} from "@/tests/integration/test-auth";

import { failureKind } from "../../../domain/result";
import { createDocumentAction } from "../../application/create-document/create-document.action";
import { createPresignedUploadUrlAction } from "../../application/create-presigned-upload-url/create-presigned-upload-url.action";
import { documentTestingRepository } from "./document-testing-repository";

const validSha256Hash = `${"A".repeat(43)}=`;

// Produces a real presigned upload (document fields + a genuine upload-validation
// token) the way the client does before calling createDocumentAction. Must run as
// the same signed-in user, since the token is bound to the owner id.
async function presignUpload(
    overrides: { name?: string; contentType?: string; size?: number } = {},
) {
    const presigned = await createPresignedUploadUrlAction({
        name: overrides.name ?? "report.pdf",
        contentType: overrides.contentType ?? "application/pdf",
        isPrivate: false,
        size: overrides.size ?? 1024,
        sha256Hash: validSha256Hash,
    });

    expectSuccessResult(presigned);

    return presigned.value;
}

describe("createDocumentAction", () => {
    describe("success", () => {
        it("persists the document and returns its id for a valid upload-validation token", async () => {
            // Arrange
            const { userId } = await signInAsSeededSystemAdministrator();
            const { document, uploadValidation } = await presignUpload();

            // Act
            const result = await createDocumentAction({
                bucket: document.bucket,
                cloudName: document.cloudName,
                contentType: document.contentType,
                id: document.id,
                name: document.name,
                scopeId: document.scopeId,
                sha256Hash: document.sha256Hash,
                size: document.size,
                uploadValidation,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.documentId).toBe(document.id);

            const persisted = await documentTestingRepository.findById(
                document.id,
            );
            expect(persisted?.name).toBe(document.name);
            expect(persisted?.cloudName).toBe(document.cloudName);
            expect(persisted?.bucket).toBe(document.bucket);
            expect(persisted?.contentType).toBe(document.contentType);
            expect(persisted?.extension).toBe("pdf");
            expect(persisted?.size).toBe(document.size);
            expect(persisted?.sha256Hash).toBe(document.sha256Hash);
            expect(persisted?.scopeId).toBe(document.scopeId);
            expect(persisted?.createdByUserId).toBe(userId);
        });
    });

    describe("failure", () => {
        it("rejects an unauthenticated caller and persists nothing", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const { document, uploadValidation } = await presignUpload();
            signOut();

            // Act / Assert
            await expect(
                createDocumentAction({
                    bucket: document.bucket,
                    cloudName: document.cloudName,
                    contentType: document.contentType,
                    id: document.id,
                    name: document.name,
                    scopeId: document.scopeId,
                    sha256Hash: document.sha256Hash,
                    size: document.size,
                    uploadValidation,
                }),
            ).rejects.toThrow();

            const persisted = await documentTestingRepository.findById(
                document.id,
            );
            expect(persisted).toBeNull();
        });

        it("rejects an empty upload-validation token with a validation error", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const { document } = await presignUpload();

            // Act
            const result = await createDocumentAction({
                bucket: document.bucket,
                cloudName: document.cloudName,
                contentType: document.contentType,
                id: document.id,
                name: document.name,
                scopeId: document.scopeId,
                sha256Hash: document.sha256Hash,
                size: document.size,
                uploadValidation: "",
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["uploadValidation"]],
            });
        });

        it("rejects a tampered upload that no longer matches its validation token", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const { document, uploadValidation } = await presignUpload();
            const tamperedSize = document.size + 1;

            // Act
            const result = await createDocumentAction({
                bucket: document.bucket,
                cloudName: document.cloudName,
                contentType: document.contentType,
                id: document.id,
                name: document.name,
                scopeId: document.scopeId,
                sha256Hash: document.sha256Hash,
                size: tamperedSize,
                uploadValidation,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });

            const persisted = await documentTestingRepository.findById(
                document.id,
            );
            expect(persisted).toBeNull();
        });
    });
});
