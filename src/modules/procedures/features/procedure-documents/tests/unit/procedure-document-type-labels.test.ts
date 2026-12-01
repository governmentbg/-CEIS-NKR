import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { findProcedureDocumentTypeLabel } from "../../components/procedure-document-type-labels";
import { ProcedureDocumentType } from "../../domain/procedure-document-type";

describe("findProcedureDocumentTypeLabel", () => {
    describe("success", () => {
        it("returns the label keyword of a known document type", () => {
            // Arrange
            const type = ProcedureDocumentType.ConcessionJustification;

            // Act
            const label = findProcedureDocumentTypeLabel(type);

            // Assert
            expect(label).toBe(
                str.procedures.documents.types.concessionJustification,
            );
        });

        it("returns undefined for a value that is not a document type", () => {
            // Arrange
            const value = "UNKNOWN_TYPE";

            // Act
            const label = findProcedureDocumentTypeLabel(value);

            // Assert
            expect(label).toBeUndefined();
        });
    });
});
