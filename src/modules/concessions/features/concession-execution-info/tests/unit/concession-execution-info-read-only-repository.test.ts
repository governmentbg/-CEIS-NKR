import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    concessionExecutionInfoMock,
    getDatabaseClientMock,
    publicationFormMock,
} = vi.hoisted(() => {
    const concessionExecutionInfoMock = {
        findFirst: vi.fn(),
        findMany: vi.fn(),
        findUnique: vi.fn(),
    };
    const publicationFormMock = {
        findMany: vi.fn(),
        findUnique: vi.fn(),
    };

    return {
        concessionExecutionInfoMock,
        getDatabaseClientMock: vi.fn(() => ({
            concessionExecutionInfo: concessionExecutionInfoMock,
            publicationForm: publicationFormMock,
        })),
        publicationFormMock,
    };
});

vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        getDatabaseClient: getDatabaseClientMock,
    }),
);

import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared/domain";
import { concessionExecutionInfoReadOnlyRepository } from "../../infrastructure/concession-execution-info-read-only-repository";
import {
    fixtureConcessionId,
    fixtureExecutionInfoId,
    fixturePublicationFormId,
    fixtureReportingYear,
} from "./concession-execution-info-fixtures";

const createdAt = new Date("2026-10-01T08:00:00.000Z");
const publishedAt = new Date("2026-10-10T08:00:00.000Z");
const storedAnswers = {
    formKey: "bg:concession-execution-info",
    providerVersion: "v1",
    values: { "concessionaireName#0": "Концесионер ЕООД" },
    repeatableInstances: {},
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe("concessionExecutionInfoReadOnlyRepository", () => {
    describe("findById", () => {
        describe("success", () => {
            it("returns the identifying fields of the stored report", async () => {
                // Arrange
                const record = {
                    id: fixtureExecutionInfoId,
                    concessionId: fixtureConcessionId,
                    publicationFormId: fixturePublicationFormId,
                    reportingYear: fixtureReportingYear,
                    publishedAt,
                };
                concessionExecutionInfoMock.findUnique.mockResolvedValue(
                    record,
                );

                // Act
                const found =
                    await concessionExecutionInfoReadOnlyRepository.findById(
                        fixtureExecutionInfoId,
                    );

                // Assert
                expect(
                    concessionExecutionInfoMock.findUnique,
                ).toHaveBeenCalledWith(
                    expect.objectContaining({
                        where: { id: fixtureExecutionInfoId },
                    }),
                );
                expect(found).toEqual(record);
            });

            it("returns null when no report has the id", async () => {
                // Arrange
                concessionExecutionInfoMock.findUnique.mockResolvedValue(
                    undefined,
                );

                // Act
                const found =
                    await concessionExecutionInfoReadOnlyRepository.findById(
                        fixtureExecutionInfoId,
                    );

                // Assert
                expect(found).toBeNull();
            });
        });
    });

    describe("findLatestPublishedAnswersBeforeYear", () => {
        describe("success", () => {
            it("returns the answers of the latest published report of an earlier year", async () => {
                // Arrange
                concessionExecutionInfoMock.findFirst.mockResolvedValue({
                    publicationFormId: fixturePublicationFormId,
                });
                publicationFormMock.findUnique.mockResolvedValue({
                    answers: storedAnswers,
                });

                // Act
                const answers =
                    await concessionExecutionInfoReadOnlyRepository.findLatestPublishedAnswersBeforeYear(
                        fixtureConcessionId,
                        fixtureReportingYear,
                    );

                // Assert
                expect(
                    concessionExecutionInfoMock.findFirst,
                ).toHaveBeenCalledWith(
                    expect.objectContaining({
                        where: {
                            concessionId: fixtureConcessionId,
                            status: PublicationFormStatus.Published,
                            reportingYear: { lt: fixtureReportingYear },
                        },
                    }),
                );
                expect(publicationFormMock.findUnique).toHaveBeenCalledWith({
                    where: { id: fixturePublicationFormId },
                    select: { answers: true },
                });
                expect(answers).toEqual(storedAnswers);
            });

            it("returns null when the concession has no earlier published report", async () => {
                // Arrange
                concessionExecutionInfoMock.findFirst.mockResolvedValue(null);

                // Act
                const answers =
                    await concessionExecutionInfoReadOnlyRepository.findLatestPublishedAnswersBeforeYear(
                        fixtureConcessionId,
                        fixtureReportingYear,
                    );

                // Assert
                expect(answers).toBeNull();
                expect(publicationFormMock.findUnique).not.toHaveBeenCalled();
            });

            it("returns null when the form of the latest report is missing", async () => {
                // Arrange
                concessionExecutionInfoMock.findFirst.mockResolvedValue({
                    publicationFormId: fixturePublicationFormId,
                });
                publicationFormMock.findUnique.mockResolvedValue(null);

                // Act
                const answers =
                    await concessionExecutionInfoReadOnlyRepository.findLatestPublishedAnswersBeforeYear(
                        fixtureConcessionId,
                        fixtureReportingYear,
                    );

                // Assert
                expect(answers).toBeNull();
            });
        });
    });

    describe("findListByConcessionId", () => {
        describe("success", () => {
            it("returns no rows without reading the forms when the concession has no reports", async () => {
                // Arrange
                concessionExecutionInfoMock.findMany.mockResolvedValue([]);

                // Act
                const rows =
                    await concessionExecutionInfoReadOnlyRepository.findListByConcessionId(
                        fixtureConcessionId,
                    );

                // Assert
                expect(rows).toEqual([]);
                expect(publicationFormMock.findMany).not.toHaveBeenCalled();
            });

            it("lists each report with the status of its form", async () => {
                // Arrange
                concessionExecutionInfoMock.findMany.mockResolvedValue([
                    {
                        id: fixtureExecutionInfoId,
                        publicationFormId: fixturePublicationFormId,
                        reportingYear: fixtureReportingYear,
                        createdAt,
                        publishedAt,
                    },
                ]);
                publicationFormMock.findMany.mockResolvedValue([
                    {
                        id: fixturePublicationFormId,
                        status: PublicationFormStatus.Published,
                    },
                ]);

                // Act
                const rows =
                    await concessionExecutionInfoReadOnlyRepository.findListByConcessionId(
                        fixtureConcessionId,
                    );

                // Assert
                expect(publicationFormMock.findMany).toHaveBeenCalledWith({
                    where: { id: { in: [fixturePublicationFormId] } },
                    select: { id: true, status: true },
                });
                expect(rows).toEqual([
                    {
                        id: fixtureExecutionInfoId,
                        publicationFormId: fixturePublicationFormId,
                        reportingYear: fixtureReportingYear,
                        createdAt,
                        publishedAt,
                        status: PublicationFormStatus.Published,
                    },
                ]);
            });

            it("falls back to draft for a report whose form is not found", async () => {
                // Arrange
                concessionExecutionInfoMock.findMany.mockResolvedValue([
                    {
                        id: fixtureExecutionInfoId,
                        publicationFormId: fixturePublicationFormId,
                        reportingYear: fixtureReportingYear,
                        createdAt,
                        publishedAt: null,
                    },
                ]);
                publicationFormMock.findMany.mockResolvedValue([]);

                // Act
                const rows =
                    await concessionExecutionInfoReadOnlyRepository.findListByConcessionId(
                        fixtureConcessionId,
                    );

                // Assert
                expect(rows).toMatchObject([
                    {
                        id: fixtureExecutionInfoId,
                        status: PublicationFormStatus.Draft,
                    },
                ]);
            });
        });
    });
});
