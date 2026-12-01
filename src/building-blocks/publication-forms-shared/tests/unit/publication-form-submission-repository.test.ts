import { beforeEach, describe, expect, it, vi } from "vitest";

const { deleteMock, findFirstMock, findManyMock, findUniqueMock } = vi.hoisted(
    () => ({
        deleteMock: vi.fn(),
        findFirstMock: vi.fn(),
        findManyMock: vi.fn(),
        findUniqueMock: vi.fn(),
    }),
);

vi.mock("../../../infrastructure/database", () => ({
    getDatabaseClient: () => ({
        publicationFormSubmission: {
            delete: deleteMock,
            findFirst: findFirstMock,
            findMany: findManyMock,
            findUnique: findUniqueMock,
        },
    }),
}));

import { PublicationFormSubmissionStatus } from "../../domain/publication-form-submission-status";
import { publicationFormSubmissionRepository } from "../../infrastructure/publication-form-submission-repository";

const publicationFormId = "6f0f4c1e-0f5e-4f1a-9e2f-8b1d3c5a7e90";
const firstSubmissionId = "0d5b6d4d-9f1e-4f0a-9b3c-2a7e4f1d6c88";
const secondSubmissionId = "3c8f9a12-4b5d-4e6f-8a90-1b2c3d4e5f60";

beforeEach(() => {
    deleteMock.mockReset();
    findFirstMock.mockReset();
    findManyMock.mockReset();
    findUniqueMock.mockReset();
    findManyMock.mockResolvedValue([]);
});

describe("publicationFormSubmissionRepository", () => {
    describe("findById", () => {
        describe("success", () => {
            it("returns null when no submission has the given id", async () => {
                // Arrange
                findUniqueMock.mockResolvedValue(null);

                // Act
                const submission =
                    await publicationFormSubmissionRepository.findById(
                        firstSubmissionId,
                    );

                // Assert
                expect(submission).toBeNull();
            });
        });
    });

    describe("findManyByStatusAndFormKinds", () => {
        describe("success", () => {
            it("scans every form of the given kinds when no form ids are narrowed", async () => {
                // Arrange
                const status = PublicationFormSubmissionStatus.Submitted;
                const kinds = ["eforms_ted"] as const;
                const limit = 5;

                // Act
                const submissions =
                    await publicationFormSubmissionRepository.findManyByStatusAndFormKinds(
                        status,
                        kinds,
                        limit,
                    );

                // Assert
                expect(submissions).toEqual([]);
                const { where } = findManyMock.mock.calls[0][0];
                expect(where).toEqual({
                    status,
                    publicationForm: { kind: { in: [...kinds] } },
                });
            });
        });
    });

    describe("deleteAllForForm", () => {
        describe("success", () => {
            it("deletes every submission of the given form", async () => {
                // Arrange
                findManyMock.mockResolvedValue([
                    { id: firstSubmissionId },
                    { id: secondSubmissionId },
                ]);

                // Act
                await publicationFormSubmissionRepository.deleteAllForForm(
                    publicationFormId,
                );

                // Assert
                expect(findManyMock).toHaveBeenCalledWith({
                    select: { id: true },
                    where: { publicationFormId },
                });
                expect(deleteMock).toHaveBeenCalledTimes(2);
                expect(deleteMock).toHaveBeenNthCalledWith(1, {
                    where: { id: firstSubmissionId },
                });
                expect(deleteMock).toHaveBeenNthCalledWith(2, {
                    where: { id: secondSubmissionId },
                });
            });
        });
    });
});
