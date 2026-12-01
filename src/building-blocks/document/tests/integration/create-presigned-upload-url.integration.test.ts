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
import { blobBuckets } from "../../../infrastructure/blob-storage";
import { createPresignedUploadUrlAction } from "../../application/create-presigned-upload-url/create-presigned-upload-url.action";
import type { CreatePresignedUploadUrlActionInput } from "../../application/create-presigned-upload-url/create-presigned-upload-url.validation";
import {
    DocumentFileMaxSizeBytes,
    DocumentImageMaxSizeBytes,
} from "../../domain/document-content";

const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validSha256Hash = `${"A".repeat(43)}=`;

function buildInput(
    overrides: Partial<CreatePresignedUploadUrlActionInput> = {},
): CreatePresignedUploadUrlActionInput {
    return {
        name: "report.pdf",
        contentType: "application/pdf",
        isPrivate: false,
        size: 1024,
        sha256Hash: validSha256Hash,
        ...overrides,
    };
}

describe("createPresignedUploadUrlAction", () => {
    describe("success", () => {
        it("returns a presigned upload URL and document for a public file, defaulting scopeId to null", async () => {
            // Arrange
            const name = "report.pdf";
            const contentType = "application/pdf";
            const size = 1024;
            const input = buildInput({
                name,
                contentType,
                isPrivate: false,
                size,
                sha256Hash: validSha256Hash,
                scopeId: undefined,
            });
            await signInAsSeededSystemAdministrator();

            // Act
            const result = await createPresignedUploadUrlAction(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.document.id).toMatch(uuidPattern);
            expect(result.value.document.cloudName).toMatch(uuidPattern);
            expect(result.value.document.bucket).toBe(blobBuckets.public);
            expect(result.value.document.name).toBe(name);
            expect(result.value.document.contentType).toBe(contentType);
            expect(result.value.document.size).toBe(size);
            expect(result.value.document.sha256Hash).toBe(validSha256Hash);
            expect(result.value.document.scopeId).toBeNull();
            expect(result.value.uploadUrl).toContain(
                result.value.document.cloudName,
            );
            expect(result.value.uploadValidation).not.toBe("");
        });

        it("uses the private bucket and keeps the provided scopeId when isPrivate is true", async () => {
            // Arrange
            const scopeId = "22222222-2222-7222-8222-222222222222";
            const input = buildInput({
                name: "logo.png",
                contentType: "image/png",
                isPrivate: true,
                scopeId,
            });
            await signInAsSeededSystemAdministrator();

            // Act
            const result = await createPresignedUploadUrlAction(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.document.bucket).toBe(blobBuckets.private);
            expect(result.value.document.scopeId).toBe(scopeId);
        });

        it.each([
            { name: "documentation.zip", contentType: "application/zip" },
            {
                name: "documentation.zip",
                contentType: "application/x-zip-compressed",
            },
            { name: "documentation.rar", contentType: "application/vnd.rar" },
            {
                name: "documentation.rar",
                contentType: "application/x-rar-compressed",
            },
        ])(
            "accepts a $contentType archive up to the file size limit",
            async ({ name, contentType }) => {
                // Arrange
                const input = buildInput({
                    name,
                    contentType,
                    size: DocumentFileMaxSizeBytes,
                });
                await signInAsSeededSystemAdministrator();

                // Act
                const result = await createPresignedUploadUrlAction(input);

                // Assert
                expectSuccessResult(result);
                expect(result.value.document.contentType).toBe(contentType);
            },
        );
    });

    describe("failure", () => {
        it("rejects an unauthenticated caller", async () => {
            // Arrange
            const input = buildInput();
            signOut();

            // Act / Assert
            await expect(
                createPresignedUploadUrlAction(input),
            ).rejects.toThrow();
        });

        it("rejects an empty name with a validation error", async () => {
            // Arrange
            const input = buildInput({ name: "" });
            await signInAsSeededSystemAdministrator();

            // Act
            const result = await createPresignedUploadUrlAction(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["name"]],
            });
        });

        it("rejects a disallowed image content type", async () => {
            // Arrange
            const input = buildInput({
                name: "animation.gif",
                contentType: "image/gif",
            });
            await signInAsSeededSystemAdministrator();

            // Act
            const result = await createPresignedUploadUrlAction(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["contentType"]],
            });
        });

        it("rejects an image larger than the image size limit", async () => {
            // Arrange
            const input = buildInput({
                name: "huge.png",
                contentType: "image/png",
                size: DocumentImageMaxSizeBytes + 1,
            });
            await signInAsSeededSystemAdministrator();

            // Act
            const result = await createPresignedUploadUrlAction(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["size"]],
            });
        });

        it("rejects a disallowed non-image content type", async () => {
            // Arrange
            const input = buildInput({
                name: "archive.7z",
                contentType: "application/x-7z-compressed",
            });
            await signInAsSeededSystemAdministrator();

            // Act
            const result = await createPresignedUploadUrlAction(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["contentType"]],
            });
        });

        it.each([
            { name: "page.html", contentType: "text/html" },
            { name: "script.js", contentType: "text/javascript" },
            { name: "clip.mp4", contentType: "video/mp4" },
            { name: "data.xml", contentType: "text/xml" },
        ])(
            "rejects a $contentType content type outside the image and application families",
            async ({ name, contentType }) => {
                // Arrange
                const input = buildInput({ name, contentType });
                await signInAsSeededSystemAdministrator();

                // Act
                const result = await createPresignedUploadUrlAction(input);

                // Assert
                expectFailureResult(result, {
                    kind: failureKind.validation,
                    issuePaths: [["contentType"]],
                });
            },
        );

        it("rejects an archive larger than the file size limit", async () => {
            // Arrange
            const input = buildInput({
                name: "documentation.zip",
                contentType: "application/zip",
                size: DocumentFileMaxSizeBytes + 1,
            });
            await signInAsSeededSystemAdministrator();

            // Act
            const result = await createPresignedUploadUrlAction(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["size"]],
            });
        });

        it("rejects a non-image document larger than the file size limit", async () => {
            // Arrange
            const input = buildInput({
                name: "huge.pdf",
                contentType: "application/pdf",
                size: DocumentFileMaxSizeBytes + 1,
            });
            await signInAsSeededSystemAdministrator();

            // Act
            const result = await createPresignedUploadUrlAction(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["size"]],
            });
        });
    });
});
