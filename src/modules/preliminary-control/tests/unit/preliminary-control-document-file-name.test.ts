import { describe, expect, it } from "vitest";
import { DocumentNameMaxLength } from "@/building-blocks/document";
import { buildPreliminaryControlDocumentFileName } from "../../documents/preliminary-control-document-file-name";

const documentTypeName = "Становище за осъществен предварителен контрол";
const versionLabel = "версия 3";

describe("buildPreliminaryControlDocumentFileName", () => {
    describe("success", () => {
        it("joins the document type, control name and version", () => {
            // Arrange
            const controlName = "Морски плаж „Север“";

            // Act
            const fileName = buildPreliminaryControlDocumentFileName({
                documentTypeName,
                controlName,
                versionLabel,
            });

            // Assert
            expect(fileName).toBe(
                `${documentTypeName} - ${controlName} - ${versionLabel}.pdf`,
            );
        });

        it("replaces path separators a control name may contain", () => {
            // Arrange
            const controlName = "Обект 1/2 \\ юг";

            // Act
            const fileName = buildPreliminaryControlDocumentFileName({
                documentTypeName,
                controlName,
                versionLabel,
            });

            // Assert
            expect(fileName).toBe(
                `${documentTypeName} - Обект 1-2 - юг - ${versionLabel}.pdf`,
            );
        });

        it("truncates a long name to the document name limit and keeps the extension", () => {
            // Arrange
            const controlName = "а".repeat(1000);

            // Act
            const fileName = buildPreliminaryControlDocumentFileName({
                documentTypeName,
                controlName,
                versionLabel,
            });

            // Assert
            expect(fileName).toHaveLength(DocumentNameMaxLength);
            expect(fileName.endsWith("а.pdf")).toBe(true);
        });
    });
});
