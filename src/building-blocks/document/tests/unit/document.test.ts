import { describe, expect, it } from "vitest";

import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import { failureKind } from "../../../domain/result";
import {
    type CreateDocumentInput,
    Document,
    DocumentExtensionMaxLength,
    DocumentMaxSizeBytes,
    DocumentNameMaxLength,
} from "../../domain/document";
import { DocumentDeletedEvent } from "../../domain/domain-events";

const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validSha256Hash = `${"A".repeat(43)}=`;

function buildInput(
    overrides: Partial<CreateDocumentInput> = {},
): CreateDocumentInput {
    return {
        name: "report.pdf",
        cloudName: "stored-name.pdf",
        bucket: "documents",
        contentType: "application/pdf",
        size: 1024,
        sha256Hash: validSha256Hash,
        ...overrides,
    };
}

describe("Document.create", () => {
    describe("success", () => {
        it("generates an id, trims fields, lowercases the extension, and defaults scopeId to null", () => {
            // Arrange
            const name = "Report.PDF";
            const cloudName = "stored-name.pdf";
            const bucket = "documents";
            const contentType = "application/pdf";
            const expectedExtension = "pdf";
            const pad = (value: string) => `  ${value}  `;
            const input = buildInput({
                id: undefined,
                name: pad(name),
                cloudName: pad(cloudName),
                bucket: pad(bucket),
                contentType: pad(contentType),
                sha256Hash: pad(validSha256Hash),
                scopeId: undefined,
            });

            // Act
            const result = Document.create(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.id).toMatch(uuidPattern);
            expect(result.value.name).toBe(name);
            expect(result.value.cloudName).toBe(cloudName);
            expect(result.value.bucket).toBe(bucket);
            expect(result.value.contentType).toBe(contentType);
            expect(result.value.extension).toBe(expectedExtension);
            expect(result.value.size).toBe(input.size);
            expect(result.value.sha256Hash).toBe(validSha256Hash);
            expect(result.value.scopeId).toBeNull();
        });

        it("uses the provided id and scopeId after trimming them", () => {
            // Arrange
            const id = "11111111-1111-7111-8111-111111111111";
            const scopeId = "22222222-2222-7222-8222-222222222222";
            const input = buildInput({
                id: `  ${id}  `,
                scopeId: `  ${scopeId}  `,
            });

            // Act
            const result = Document.create(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.id).toBe(id);
            expect(result.value.scopeId).toBe(scopeId);
        });
    });

    describe("failure", () => {
        it("rejects a name containing a forward slash", () => {
            // Arrange
            const input = buildInput({ name: "folder/report.pdf" });

            // Act
            const result = Document.create(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["name"]],
            });
        });

        it("rejects a name containing a backslash", () => {
            // Arrange
            const input = buildInput({ name: "folder\\report.pdf" });

            // Act
            const result = Document.create(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["name"]],
            });
        });

        it("rejects a name with no extension", () => {
            // Arrange
            const input = buildInput({ name: "report" });

            // Act
            const result = Document.create(input);

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });

        it("rejects a name ending with a dot", () => {
            // Arrange
            const input = buildInput({ name: "report." });

            // Act
            const result = Document.create(input);

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });

        it("rejects a name that is only an extension", () => {
            // Arrange
            const input = buildInput({ name: ".gitignore" });

            // Act
            const result = Document.create(input);

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });

        it("rejects an extension longer than the maximum length", () => {
            // Arrange
            const extension = "x".repeat(DocumentExtensionMaxLength + 1);
            const input = buildInput({ name: `report.${extension}` });

            // Act
            const result = Document.create(input);

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });

        it("rejects an empty required field", () => {
            // Arrange
            const input = buildInput({ cloudName: "   " });

            // Act
            const result = Document.create(input);

            // Assert
            expectFailureResult(result, { issuePaths: [["cloudName"]] });
        });

        it("rejects a size below the minimum", () => {
            // Arrange
            const input = buildInput({ size: 0 });

            // Act
            const result = Document.create(input);

            // Assert
            expectFailureResult(result, { issuePaths: [["size"]] });
        });

        it("rejects a size above the maximum", () => {
            // Arrange
            const input = buildInput({ size: DocumentMaxSizeBytes + 1 });

            // Act
            const result = Document.create(input);

            // Assert
            expectFailureResult(result, { issuePaths: [["size"]] });
        });

        it("rejects an invalid sha256 hash", () => {
            // Arrange
            const input = buildInput({ sha256Hash: "not-a-valid-hash" });

            // Act
            const result = Document.create(input);

            // Assert
            expectFailureResult(result, { issuePaths: [["sha256Hash"]] });
        });

        it("rejects a provided id that is not a uuid", () => {
            // Arrange
            const input = buildInput({ id: "not-a-uuid" });

            // Act
            const result = Document.create(input);

            // Assert
            expectFailureResult(result, { issuePaths: [["id"]] });
        });

        it("rejects a provided scopeId that is not a uuid", () => {
            // Arrange
            const input = buildInput({ scopeId: "not-a-uuid" });

            // Act
            const result = Document.create(input);

            // Assert
            expectFailureResult(result, { issuePaths: [["scopeId"]] });
        });
    });
});

describe("Document.rename", () => {
    describe("success", () => {
        it("trims the base name and keeps the existing extension", () => {
            // Arrange
            const document = buildDocument();

            // Act
            const result = document.rename("  Renamed Report  ");

            // Assert
            expectSuccessResult(result);
            expect(document.name).toBe("Renamed Report.pdf");
            expect(document.extension).toBe("pdf");
        });
    });

    describe("failure", () => {
        it("rejects an empty base name", () => {
            // Arrange
            const document = buildDocument();

            // Act
            const result = document.rename("   ");

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["name"]],
            });
        });

        it("rejects a base name containing a forward slash", () => {
            // Arrange
            const document = buildDocument();

            // Act
            const result = document.rename("folder/report");

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["name"]],
            });
        });

        it("rejects a base name containing a backslash", () => {
            // Arrange
            const document = buildDocument();

            // Act
            const result = document.rename("folder\\report");

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["name"]],
            });
        });

        it("rejects a base name ending with a dot", () => {
            // Arrange
            const document = buildDocument();

            // Act
            const result = document.rename("report.");

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });

        it("rejects a base name that fits alone but exceeds the maximum length once the existing extension is appended", () => {
            // Arrange
            const document = buildDocument();
            const baseName = "x".repeat(DocumentNameMaxLength - 2);

            // Act
            const result = document.rename(baseName);

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });
    });
});

describe("Document.delete", () => {
    describe("success", () => {
        it("returns a DocumentDeletedEvent carrying the document's own id, bucket, and cloudName", () => {
            // Arrange
            const document = buildDocument();

            // Act
            const result = document.delete();

            // Assert
            expect(result.domainEvents).toEqual([
                DocumentDeletedEvent.create({
                    documentId: document.id,
                    bucket: document.bucket,
                    cloudName: document.cloudName,
                }),
            ]);
        });
    });
});

function buildDocument(overrides: Partial<CreateDocumentInput> = {}): Document {
    const result = Document.create(buildInput(overrides));
    if (!result.isSuccess) {
        throw new Error("Expected Document.create to succeed in test setup");
    }
    return result.value;
}
