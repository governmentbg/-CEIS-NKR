import { beforeEach, describe, expect, it, vi } from "vitest";

const { getDatabaseClientMock, findUniqueMock, queryRawMock } = vi.hoisted(
    () => ({
        findUniqueMock: vi.fn(),
        getDatabaseClientMock: vi.fn(),
        queryRawMock: vi.fn(),
    }),
);

vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        getDatabaseClient: getDatabaseClientMock,
    }),
);

import { ConcessionExecutionInfo } from "../../domain/concession-execution-info";
import { concessionExecutionInfoFormKey } from "../../domain/concession-execution-info-form-key";
import { ConcessionExecutionInfoStatus } from "../../domain/concession-execution-info-status";
import { concessionExecutionInfoRepository } from "../../infrastructure/concession-execution-info-repository";
import {
    fixtureConcessionId,
    fixtureExecutionInfoId,
    fixturePublicationFormId,
    fixtureReportingYear,
} from "./concession-execution-info-fixtures";

const createdAt = new Date("2026-10-01T08:00:00.000Z");
const updatedAt = new Date("2026-10-01T08:00:00.000Z");

const storedRow = {
    id: fixtureExecutionInfoId,
    concessionId: fixtureConcessionId,
    publicationFormId: fixturePublicationFormId,
    formKey: concessionExecutionInfoFormKey,
    reportingYear: fixtureReportingYear,
    status: ConcessionExecutionInfoStatus.Draft,
    publishedAt: null,
    createdAt,
    updatedAt,
};

beforeEach(() => {
    vi.clearAllMocks();
    getDatabaseClientMock.mockReturnValue({
        concessionExecutionInfo: { findUnique: findUniqueMock },
        $queryRaw: queryRawMock,
    });
});

describe("concessionExecutionInfoRepository", () => {
    describe("findByPublicationFormId", () => {
        describe("success", () => {
            it("returns the report owned by the publication form", async () => {
                // Arrange
                findUniqueMock.mockResolvedValue(storedRow);

                // Act
                const report =
                    await concessionExecutionInfoRepository.findByPublicationFormId(
                        fixturePublicationFormId,
                    );

                // Assert
                expect(findUniqueMock).toHaveBeenCalledWith({
                    where: { publicationFormId: fixturePublicationFormId },
                });
                expect(report).toBeInstanceOf(ConcessionExecutionInfo);
                expect(report?.id).toBe(fixtureExecutionInfoId);
            });

            it("returns null when no report is owned by the publication form", async () => {
                // Arrange
                findUniqueMock.mockResolvedValue(null);

                // Act
                const report =
                    await concessionExecutionInfoRepository.findByPublicationFormId(
                        fixturePublicationFormId,
                    );

                // Assert
                expect(report).toBeNull();
            });
        });
    });

    describe("findByIdForUpdate", () => {
        describe("success", () => {
            it("locks the report row and returns it when it exists", async () => {
                // Arrange
                queryRawMock.mockResolvedValue([
                    { id: fixtureExecutionInfoId },
                ]);
                findUniqueMock.mockResolvedValue(storedRow);

                // Act
                const report =
                    await concessionExecutionInfoRepository.findByIdForUpdate(
                        fixtureExecutionInfoId,
                    );

                // Assert
                expect(queryRawMock).toHaveBeenCalledTimes(1);
                expect(findUniqueMock).toHaveBeenCalledWith({
                    where: { id: fixtureExecutionInfoId },
                });
                expect(report?.id).toBe(fixtureExecutionInfoId);
            });

            it("returns null without reading the report when the lock finds no row", async () => {
                // Arrange
                queryRawMock.mockResolvedValue([]);

                // Act
                const report =
                    await concessionExecutionInfoRepository.findByIdForUpdate(
                        fixtureExecutionInfoId,
                    );

                // Assert
                expect(report).toBeNull();
                expect(findUniqueMock).not.toHaveBeenCalled();
            });
        });
    });

    describe("findByPublicationFormIdForUpdate", () => {
        describe("success", () => {
            it("locks the report owned by the publication form and returns it", async () => {
                // Arrange
                queryRawMock.mockResolvedValue([
                    { id: fixtureExecutionInfoId },
                ]);
                findUniqueMock.mockResolvedValue(storedRow);

                // Act
                const report =
                    await concessionExecutionInfoRepository.findByPublicationFormIdForUpdate(
                        fixturePublicationFormId,
                    );

                // Assert
                expect(findUniqueMock).toHaveBeenCalledWith({
                    where: { id: fixtureExecutionInfoId },
                });
                expect(report?.publicationFormId).toBe(
                    fixturePublicationFormId,
                );
            });

            it("returns null without reading the report when no report is owned by the publication form", async () => {
                // Arrange
                queryRawMock.mockResolvedValue([]);

                // Act
                const report =
                    await concessionExecutionInfoRepository.findByPublicationFormIdForUpdate(
                        fixturePublicationFormId,
                    );

                // Assert
                expect(report).toBeNull();
                expect(findUniqueMock).not.toHaveBeenCalled();
            });
        });
    });
});
