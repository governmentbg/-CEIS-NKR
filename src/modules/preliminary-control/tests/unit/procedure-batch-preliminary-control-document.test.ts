import { describe, expect, it } from "vitest";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    ProcedureBatchPreliminaryControlDocument,
    type ProcedureBatchPreliminaryControlDocumentProps,
    ProcedureBatchPreliminaryControlHtmlContentMaxLength,
} from "../../domain/procedure-batch-preliminary-control-document";
import { ProcedureBatchPreliminaryControlDocumentStatus } from "../../domain/procedure-batch-preliminary-control-document-status";
import { ProcedureBatchPreliminaryControlDocumentType } from "../../domain/procedure-batch-preliminary-control-document-type";

const controlId = "0199a5c1-0000-7000-8000-000000000001";
const pdfDocumentId = "0199a5c1-0000-7000-8000-000000000002";
const updatedAt = new Date("2026-10-19T08:00:00.000Z");

function buildVersion(
    overrides: Partial<ProcedureBatchPreliminaryControlDocumentProps> = {},
): ProcedureBatchPreliminaryControlDocument {
    return new ProcedureBatchPreliminaryControlDocument({
        id: "0199a5c1-0000-7000-8000-000000000003",
        controlId,
        type: ProcedureBatchPreliminaryControlDocumentType.Opinion,
        status: ProcedureBatchPreliminaryControlDocumentStatus.Active,
        versionNumber: 1,
        htmlContent: "<p>Чернова</p>",
        documentId: null,
        generatedAt: null,
        updatedAt,
        ...overrides,
    });
}

function buildFrozenVersion(
    overrides: Partial<ProcedureBatchPreliminaryControlDocumentProps> = {},
): ProcedureBatchPreliminaryControlDocument {
    return buildVersion({
        documentId: pdfDocumentId,
        generatedAt: updatedAt,
        ...overrides,
    });
}

describe("ProcedureBatchPreliminaryControlDocument.createInitial", () => {
    describe("success", () => {
        it("creates an empty active draft as version 1", () => {
            // Arrange
            const type =
                ProcedureBatchPreliminaryControlDocumentType.RecommendationsReport;

            // Act
            const version =
                ProcedureBatchPreliminaryControlDocument.createInitial({
                    controlId,
                    type,
                });

            // Assert
            expect(version.controlId).toBe(controlId);
            expect(version.type).toBe(type);
            expect(version.versionNumber).toBe(1);
            expect(version.htmlContent).toBe("");
            expect(version.isActive).toBe(true);
            expect(version.isFrozen).toBe(false);
            expect(version.generatedAt).toBeNull();
        });
    });
});

describe("ProcedureBatchPreliminaryControlDocument.isSameVersionAs", () => {
    describe("success", () => {
        it("returns true for the id and updatedAt the version was loaded with", () => {
            // Arrange
            const version = buildVersion();

            // Act
            const same = version.isSameVersionAs({
                versionId: version.id,
                updatedAt: new Date(updatedAt),
            });

            // Assert
            expect(same).toBe(true);
        });

        it("returns false once the version was updated after the token was taken", () => {
            // Arrange
            const version = buildVersion();

            // Act
            const same = version.isSameVersionAs({
                versionId: version.id,
                updatedAt: new Date(updatedAt.getTime() - 1),
            });

            // Assert
            expect(same).toBe(false);
        });
    });
});

describe("ProcedureBatchPreliminaryControlDocument.updateHtmlContent", () => {
    describe("success", () => {
        it("overwrites a draft in place", () => {
            // Arrange
            const version = buildVersion();
            const htmlContent = "<p>Ново съдържание</p>";

            // Act
            const result = version.updateHtmlContent(htmlContent);

            // Assert
            expectSuccessResult(result);
            expect(version.htmlContent).toBe(htmlContent);
        });
    });

    describe("failure", () => {
        it("refuses a version that already has its PDF", () => {
            // Arrange
            const htmlContent = "<p>Генерирано</p>";
            const version = buildFrozenVersion({ htmlContent });

            // Act
            const result = version.updateHtmlContent("<p>Промяна</p>");

            // Assert
            expectFailureResult(result);
            expect(version.htmlContent).toBe(htmlContent);
        });

        it("refuses content longer than the maximum length", () => {
            // Arrange
            const version = buildVersion();

            // Act
            const result = version.updateHtmlContent(
                "а".repeat(
                    ProcedureBatchPreliminaryControlHtmlContentMaxLength + 1,
                ),
            );

            // Assert
            expectFailureResult(result, { issuePaths: [["htmlContent"]] });
        });
    });
});

describe("ProcedureBatchPreliminaryControlDocument.createNextVersion", () => {
    describe("success", () => {
        it("creates the next active draft with the new content", () => {
            // Arrange
            const version = buildFrozenVersion({ versionNumber: 2 });
            const htmlContent = "<p>Трета версия</p>";

            // Act
            const result = version.createNextVersion(htmlContent);

            // Assert
            expectSuccessResult(result);
            expect(result.value.id).not.toBe(version.id);
            expect(result.value.controlId).toBe(version.controlId);
            expect(result.value.type).toBe(version.type);
            expect(result.value.versionNumber).toBe(3);
            expect(result.value.htmlContent).toBe(htmlContent);
            expect(result.value.isActive).toBe(true);
            expect(result.value.isFrozen).toBe(false);
        });
    });

    describe("failure", () => {
        it("refuses a draft, which is overwritten in place instead", () => {
            // Arrange
            const version = buildVersion();

            // Act
            const result = version.createNextVersion("<p>Промяна</p>");

            // Assert
            expectFailureResult(result);
        });

        it("refuses an archived version", () => {
            // Arrange
            const version = buildFrozenVersion({
                status: ProcedureBatchPreliminaryControlDocumentStatus.Archived,
            });

            // Act
            const result = version.createNextVersion("<p>Промяна</p>");

            // Assert
            expectFailureResult(result);
        });
    });
});

describe("ProcedureBatchPreliminaryControlDocument.archive", () => {
    describe("success", () => {
        it("archives the active version that has its PDF", () => {
            // Arrange
            const version = buildFrozenVersion();

            // Act
            const result = version.archive();

            // Assert
            expectSuccessResult(result);
            expect(version.status).toBe(
                ProcedureBatchPreliminaryControlDocumentStatus.Archived,
            );
        });
    });

    describe("failure", () => {
        it("refuses a draft, so no archived version is ever without its PDF", () => {
            // Arrange
            const version = buildVersion();

            // Act
            const result = version.archive();

            // Assert
            expectFailureResult(result);
            expect(version.isActive).toBe(true);
        });
    });
});

describe("ProcedureBatchPreliminaryControlDocument.attachPdf", () => {
    describe("success", () => {
        it("sets the PDF and its generation time, freezing the version", () => {
            // Arrange
            const version = buildVersion();
            const generatedAt = new Date("2026-10-19T09:30:00.000Z");

            // Act
            const result = version.attachPdf({
                documentId: pdfDocumentId,
                generatedAt,
            });

            // Assert
            expectSuccessResult(result);
            expect(version.documentId).toBe(pdfDocumentId);
            expect(version.generatedAt).toEqual(generatedAt);
            expect(version.isFrozen).toBe(true);
        });
    });

    describe("failure", () => {
        it("refuses a version that already has its PDF", () => {
            // Arrange
            const version = buildFrozenVersion();

            // Act
            const result = version.attachPdf({
                documentId: "0199a5c1-0000-7000-8000-000000000009",
                generatedAt: new Date(),
            });

            // Assert
            expectFailureResult(result);
            expect(version.documentId).toBe(pdfDocumentId);
        });
    });
});
