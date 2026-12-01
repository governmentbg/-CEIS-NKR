import { describe, expect, it } from "vitest";

import {
    getProcedureDocumentTypeConfig,
    getRequiredProcedureDocumentTypes,
    isValidProcedureDocumentType,
    ProcedureDocumentType,
} from "../../domain/procedure-document-type";

describe("getRequiredProcedureDocumentTypes", () => {
    describe("success", () => {
        it("returns exactly the concession documentation and justification types", () => {
            // Act
            const requiredTypes = getRequiredProcedureDocumentTypes();

            // Assert
            expect(new Set(requiredTypes)).toEqual(
                new Set([
                    ProcedureDocumentType.ConcessionDocumentation,
                    ProcedureDocumentType.ConcessionJustification,
                ]),
            );
        });
    });
});

describe("getProcedureDocumentTypeConfig", () => {
    describe("success", () => {
        it("marks the concession justification as required and single-upload", () => {
            // Act
            const config = getProcedureDocumentTypeConfig(
                ProcedureDocumentType.ConcessionJustification,
            );

            // Assert
            expect(config.isRequired).toBe(true);
            expect(config.isMultiple).toBe(false);
        });

        it("marks the concession documentation as required and multiple-upload", () => {
            // Act
            const config = getProcedureDocumentTypeConfig(
                ProcedureDocumentType.ConcessionDocumentation,
            );

            // Assert
            expect(config.isRequired).toBe(true);
            expect(config.isMultiple).toBe(true);
        });
    });
});

describe("isValidProcedureDocumentType", () => {
    describe("success", () => {
        it("returns true for a known type value", () => {
            // Act / Assert
            expect(
                isValidProcedureDocumentType(
                    ProcedureDocumentType.ConcessionDocumentation,
                ),
            ).toBe(true);
        });

        it("returns false for an unknown value", () => {
            // Act / Assert
            expect(isValidProcedureDocumentType("UNKNOWN")).toBe(false);
        });
    });
});
