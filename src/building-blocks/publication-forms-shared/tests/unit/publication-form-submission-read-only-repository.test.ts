import { beforeEach, describe, expect, it, vi } from "vitest";

import { PublicationFormSubmissionStatus } from "../../domain/publication-form-submission-status";
import { TedPublicationFormKey } from "../../domain/ted-form-keys";
import { publicationFormSubmissionReadOnlyRepository } from "../../infrastructure/publication-form-submission-read-only-repository";

const findManyMock = vi.fn();
const findFirstMock = vi.fn();

vi.mock("@/building-blocks/infrastructure/database", () => ({
    getDatabaseClient: () => ({
        publicationFormSubmission: {
            findMany: findManyMock,
            findFirst: findFirstMock,
        },
    }),
}));

const publicationFormId = "3fa85f64-5717-4562-b3fc-2c963f66afa6";
const providerVersion = "1.14.0";
const createdAt = new Date("2026-06-01T08:00:00.000Z");
const validationReport = {
    passed: false,
    issues: [],
    checkedAt: "2026-06-01T08:00:01.000Z",
};
const submittedAnswers = {
    formKey: TedPublicationFormKey.ConcessionNotice,
    providerVersion,
    values: { "BT-24-Procedure#0": "Concession" },
    repeatableInstances: {},
};

beforeEach(() => {
    findManyMock.mockReset();
    findFirstMock.mockReset();
});

describe("publicationFormSubmissionReadOnlyRepository.findByFormId", () => {
    describe("success", () => {
        it("lists the form's attempts newest first with the validation report parsed", async () => {
            // Arrange
            findManyMock.mockResolvedValue([
                {
                    id: "attempt-2",
                    attempt: 2,
                    status: PublicationFormSubmissionStatus.Failed,
                    validationReport,
                    externalPublicationNumber: null,
                    createdAt,
                },
            ]);

            // Act
            const attempts =
                await publicationFormSubmissionReadOnlyRepository.findByFormId(
                    publicationFormId,
                );

            // Assert
            expect(findManyMock).toHaveBeenCalledWith({
                where: { publicationFormId },
                orderBy: { attempt: "desc" },
                select: {
                    id: true,
                    attempt: true,
                    status: true,
                    validationReport: true,
                    externalPublicationNumber: true,
                    createdAt: true,
                },
            });
            expect(attempts).toEqual([
                {
                    id: "attempt-2",
                    attempt: 2,
                    status: PublicationFormSubmissionStatus.Failed,
                    validationReport,
                    externalPublicationNumber: null,
                    createdAt,
                },
            ]);
        });

        it("maps an attempt without a validation report to a null report", async () => {
            // Arrange
            findManyMock.mockResolvedValue([
                {
                    id: "attempt-1",
                    attempt: 1,
                    status: PublicationFormSubmissionStatus.Submitting,
                    validationReport: null,
                    externalPublicationNumber: null,
                    createdAt,
                },
            ]);

            // Act
            const [attempt] =
                await publicationFormSubmissionReadOnlyRepository.findByFormId(
                    publicationFormId,
                );

            // Assert
            expect(attempt.validationReport).toBeNull();
        });
    });
});

describe("publicationFormSubmissionReadOnlyRepository.findPublishedNoticeReference", () => {
    describe("success", () => {
        it("returns the identifier and publication number of the latest published attempt", async () => {
            // Arrange
            const externalId = "ted-notice-identifier";
            const externalPublicationNumber = "123456-2026";
            findFirstMock.mockResolvedValue({
                externalId,
                externalPublicationNumber,
            });

            // Act
            const reference =
                await publicationFormSubmissionReadOnlyRepository.findPublishedNoticeReference(
                    publicationFormId,
                );

            // Assert
            expect(findFirstMock).toHaveBeenCalledWith({
                where: {
                    publicationFormId,
                    status: PublicationFormSubmissionStatus.Published,
                },
                orderBy: { attempt: "desc" },
                select: {
                    externalId: true,
                    externalPublicationNumber: true,
                },
            });
            expect(reference).toEqual({
                noticeIdentifier: externalId,
                publicationNumber: externalPublicationNumber,
            });
        });

        it("returns null when the form has no published attempt", async () => {
            // Arrange
            findFirstMock.mockResolvedValue(null);

            // Act
            const reference =
                await publicationFormSubmissionReadOnlyRepository.findPublishedNoticeReference(
                    publicationFormId,
                );

            // Assert
            expect(reference).toBeNull();
        });
    });
});

describe("publicationFormSubmissionReadOnlyRepository.findPublishedNoticeArtifact", () => {
    describe("success", () => {
        it("returns the serialized notice and the parsed answers of the latest published attempt", async () => {
            // Arrange
            const serializedOutput = "<ContractNotice/>";
            findFirstMock.mockResolvedValue({
                providerVersion,
                serializedOutput,
                submittedAnswers,
            });

            // Act
            const artifact =
                await publicationFormSubmissionReadOnlyRepository.findPublishedNoticeArtifact(
                    publicationFormId,
                );

            // Assert
            expect(findFirstMock).toHaveBeenCalledWith({
                where: {
                    publicationFormId,
                    status: PublicationFormSubmissionStatus.Published,
                },
                orderBy: { attempt: "desc" },
                select: {
                    providerVersion: true,
                    serializedOutput: true,
                    submittedAnswers: true,
                },
            });
            expect(artifact).toEqual({
                providerVersion,
                serializedOutput,
                submittedAnswers,
            });
        });

        it("returns null when the form has no published attempt", async () => {
            // Arrange
            findFirstMock.mockResolvedValue(null);

            // Act
            const artifact =
                await publicationFormSubmissionReadOnlyRepository.findPublishedNoticeArtifact(
                    publicationFormId,
                );

            // Assert
            expect(artifact).toBeNull();
        });

        it("returns null when the stored answers are not a valid answer set", async () => {
            // Arrange
            findFirstMock.mockResolvedValue({
                providerVersion,
                serializedOutput: null,
                submittedAnswers: { formKey: "", values: "not-a-record" },
            });

            // Act
            const artifact =
                await publicationFormSubmissionReadOnlyRepository.findPublishedNoticeArtifact(
                    publicationFormId,
                );

            // Assert
            expect(artifact).toBeNull();
        });
    });
});
