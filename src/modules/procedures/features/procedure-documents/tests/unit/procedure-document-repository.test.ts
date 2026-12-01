import { beforeEach, describe, expect, it, vi } from "vitest";

const { procedureDocumentFindUniqueMock } = vi.hoisted(() => ({
    procedureDocumentFindUniqueMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    getDatabaseClient: () => ({
        procedureDocument: { findUnique: procedureDocumentFindUniqueMock },
    }),
}));

import { procedureDocumentRepository } from "../../infrastructure/procedure-document-repository";

const procedureDocumentId = "019ee082-1de6-7000-a92b-01af505a2bd1";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("procedureDocumentRepository.findById", () => {
    describe("success", () => {
        it("returns null when no procedure document has the id", async () => {
            // Arrange
            procedureDocumentFindUniqueMock.mockResolvedValue(null);

            // Act
            const procedureDocument =
                await procedureDocumentRepository.findById(procedureDocumentId);

            // Assert
            expect(procedureDocument).toBeNull();
            expect(procedureDocumentFindUniqueMock).toHaveBeenCalledWith(
                expect.objectContaining({ where: { id: procedureDocumentId } }),
            );
        });
    });
});
