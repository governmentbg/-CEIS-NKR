import { beforeEach, describe, expect, it, vi } from "vitest";

const { findFirstMock, findManyMock, findUniqueMock } = vi.hoisted(() => ({
    findFirstMock: vi.fn(),
    findManyMock: vi.fn(),
    findUniqueMock: vi.fn(),
}));

vi.mock("../../../infrastructure/database", () => ({
    getDatabaseClient: () => ({
        publicationForm: {
            findUnique: findUniqueMock,
            findMany: findManyMock,
            findFirst: findFirstMock,
        },
    }),
}));

import { publicationFormReadOnlyRepository } from "../../infrastructure/publication-form-read-only-repository";

const publicationFormId = "6f0f4c1e-0f5e-4f1a-9e2f-8b1d3c5a7e90";
const cursorFormId = "0d5b6d4d-9f1e-4f0a-9b3c-2a7e4f1d6c88";
const formKeys = ["ted:cn19"];

beforeEach(() => {
    findUniqueMock.mockReset();
    findManyMock.mockReset();
    findFirstMock.mockReset();
    findManyMock.mockResolvedValue([]);
});

describe("publicationFormReadOnlyRepository", () => {
    describe("findStatusById", () => {
        describe("success", () => {
            it("returns null when no form has the given id", async () => {
                // Arrange
                findUniqueMock.mockResolvedValue(null);

                // Act
                const status =
                    await publicationFormReadOnlyRepository.findStatusById(
                        publicationFormId,
                    );

                // Assert
                expect(status).toBeNull();
            });
        });
    });

    describe("findPublishedIdsMissingExportedDocument", () => {
        describe("success", () => {
            it("continues the page after the given form id and skips that form", async () => {
                // Arrange
                const limit = 10;

                // Act
                await publicationFormReadOnlyRepository.findPublishedIdsMissingExportedDocument(
                    formKeys,
                    limit,
                    cursorFormId,
                );

                // Assert
                expect(findManyMock).toHaveBeenCalledWith(
                    expect.objectContaining({
                        take: limit,
                        cursor: { id: cursorFormId },
                        skip: 1,
                    }),
                );
            });
        });
    });
});
