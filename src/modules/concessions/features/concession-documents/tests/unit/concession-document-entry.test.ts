import { describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { ConcessionDocumentEntry } from "../../domain/concession-document-entry";

const concessionDocumentId = "019ee082-2000-7000-a92b-02af505a2bb6";
const documentId = "019ee082-4000-7000-a92b-04af505a2bb6";
const amendmentConcessionDocumentId = "019ee082-5000-7000-a92b-05af505a2bb6";
const deactivatedAt = new Date("2026-04-10T08:00:00.000Z");

describe("ConcessionDocumentEntry.create", () => {
    describe("success", () => {
        it("creates an active, public entry for valid identifiers", () => {
            // Arrange
            const input = { concessionDocumentId, documentId };

            // Act
            const result = ConcessionDocumentEntry.create(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.documentId).toBe(documentId);
            expect(result.value.isActive).toBe(true);
            expect(result.value.isPublic).toBe(true);
        });
    });

    describe("failure", () => {
        it("rejects a document id that is not a valid identifier", () => {
            // Arrange
            const invalidDocumentId = "not-a-uuid";

            // Act
            const result = ConcessionDocumentEntry.create({
                concessionDocumentId,
                documentId: invalidDocumentId,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["documentId"]],
            });
        });
    });
});

describe("ConcessionDocumentEntry.copyForOriginal", () => {
    describe("success", () => {
        it("keeps the deactivation date of a retired entry when copying it for the original", () => {
            // Arrange
            const retired = new ConcessionDocumentEntry({
                id: "019ee082-3000-7000-a92b-03af505a2bb6",
                concessionDocumentId: amendmentConcessionDocumentId,
                documentId,
                activeUntil: deactivatedAt,
                isPublic: true,
                sourceConcessionDocumentEntryId: null,
            });

            // Act
            const copy = retired.copyForOriginal(concessionDocumentId);

            // Assert
            expect(copy.activeUntil).toEqual(deactivatedAt);
            expect(copy.isActive).toBe(false);
            expect(copy.concessionDocumentId).toBe(concessionDocumentId);
        });
    });
});
