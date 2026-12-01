import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/building-blocks/infrastructure/database", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/infrastructure/database")
    >()),
    getDatabaseClient: vi.fn(),
}));

import { createUuid } from "@/building-blocks/domain/ids";
import { getDatabaseClient } from "@/building-blocks/infrastructure/database";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";
import { procedurePublicationReadOnlyRepository } from "../../infrastructure/procedure-publication-read-only-repository";

const findFirstMock = vi.fn();
const findManyMock = vi.fn();
const findUniqueMock = vi.fn();

const procedureId = createUuid();
const publicationId = createUuid();
const publicationFormId = createUuid();
const publishedAt = new Date("2026-03-01T00:00:00.000Z");

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getDatabaseClient).mockReturnValue({
        procedurePublication: {
            findFirst: findFirstMock,
            findMany: findManyMock,
            findUnique: findUniqueMock,
        },
    } as never);
});

describe("procedurePublicationReadOnlyRepository.findPublishedByProcedureId", () => {
    describe("success", () => {
        it("maps only the rows that carry a publication date to publication records", async () => {
            // Arrange
            const published = {
                id: publicationId,
                kind: ProcedurePublicationKind.ConcessionNotice,
                noticeIdentifier: "notice-1",
                publicationNumber: "2026-CN-0001",
                publishedAt,
            };
            findManyMock.mockResolvedValue([
                published,
                { ...published, id: createUuid(), publishedAt: null },
            ]);

            // Act
            const records =
                await procedurePublicationReadOnlyRepository.findPublishedByProcedureId(
                    procedureId,
                );

            // Assert
            expect(records).toEqual([
                {
                    id: publicationId,
                    kind: ProcedurePublicationKind.ConcessionNotice,
                    noticeIdentifier: "notice-1",
                    publicationNumber: "2026-CN-0001",
                    publishedAt,
                },
            ]);
        });

        it("lists a migrated corrigendum dated before its notice after the notice it corrects", async () => {
            // Arrange
            const noticeId = createUuid();
            const corrigendumId = createUuid();
            const notice = {
                id: noticeId,
                correctsPublicationId: null,
                kind: ProcedurePublicationKind.ConcessionNotice,
                publishedAt: new Date("2021-12-22T00:00:00.000Z"),
            };
            const corrigendum = {
                id: corrigendumId,
                correctsPublicationId: noticeId,
                kind: ProcedurePublicationKind.Corrigendum,
                publishedAt: new Date("2021-12-06T00:00:00.000Z"),
            };
            findManyMock.mockResolvedValue([corrigendum, notice]);

            // Act
            const records =
                await procedurePublicationReadOnlyRepository.findPublishedByProcedureId(
                    procedureId,
                );

            // Assert
            expect(records.map((record) => record.id)).toEqual([
                noticeId,
                corrigendumId,
            ]);
        });

        it("keeps a correction chain published in date order unchanged", async () => {
            // Arrange
            const firstNotice = {
                id: createUuid(),
                correctsPublicationId: null,
                kind: ProcedurePublicationKind.ConcessionNotice,
                publishedAt: new Date("2026-01-01T00:00:00.000Z"),
            };
            const firstCorrigendum = {
                id: createUuid(),
                correctsPublicationId: firstNotice.id,
                kind: ProcedurePublicationKind.Corrigendum,
                publishedAt: new Date("2026-02-01T00:00:00.000Z"),
            };
            const secondCorrigendum = {
                id: createUuid(),
                correctsPublicationId: firstCorrigendum.id,
                kind: ProcedurePublicationKind.Corrigendum,
                publishedAt: new Date("2026-03-01T00:00:00.000Z"),
            };
            const rowsInDateOrder = [
                firstNotice,
                firstCorrigendum,
                secondCorrigendum,
            ];
            findManyMock.mockResolvedValue(rowsInDateOrder);

            // Act
            const records =
                await procedurePublicationReadOnlyRepository.findPublishedByProcedureId(
                    procedureId,
                );

            // Assert
            expect(records.map((record) => record.id)).toEqual(
                rowsInDateOrder.map((row) => row.id),
            );
        });
    });
});

describe("procedurePublicationReadOnlyRepository.findGazetteStateByProcedureIdAndKind", () => {
    describe("success", () => {
        it("returns null when the procedure holds no publication of the kind", async () => {
            // Arrange
            findFirstMock.mockResolvedValue(null);

            // Act
            const state =
                await procedurePublicationReadOnlyRepository.findGazetteStateByProcedureIdAndKind(
                    procedureId,
                    ProcedurePublicationKind.ConcessionNotice,
                );

            // Assert
            expect(state).toBeNull();
        });

        it("reads the oldest concession notice first", async () => {
            // Arrange
            findFirstMock.mockResolvedValue({ id: publicationId });

            // Act
            await procedurePublicationReadOnlyRepository.findGazetteStateByProcedureIdAndKind(
                procedureId,
                ProcedurePublicationKind.ConcessionNotice,
            );

            // Assert
            expect(findFirstMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: {
                        procedureId,
                        kind: ProcedurePublicationKind.ConcessionNotice,
                    },
                    orderBy: { createdAt: "asc" },
                }),
            );
        });

        it("reads the newest corrigendum first", async () => {
            // Arrange
            findFirstMock.mockResolvedValue({ id: publicationId });

            // Act
            await procedurePublicationReadOnlyRepository.findGazetteStateByProcedureIdAndKind(
                procedureId,
                ProcedurePublicationKind.Corrigendum,
            );

            // Assert
            expect(findFirstMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: {
                        procedureId,
                        kind: ProcedurePublicationKind.Corrigendum,
                    },
                    orderBy: { createdAt: "desc" },
                }),
            );
        });
    });
});

describe("procedurePublicationReadOnlyRepository.findById", () => {
    describe("success", () => {
        it("returns null when no publication has the id", async () => {
            // Arrange
            findUniqueMock.mockResolvedValue(null);

            // Act
            const record =
                await procedurePublicationReadOnlyRepository.findById(
                    publicationId,
                );

            // Assert
            expect(findUniqueMock).toHaveBeenCalledWith(
                expect.objectContaining({ where: { id: publicationId } }),
            );
            expect(record).toBeNull();
        });
    });
});

describe("procedurePublicationReadOnlyRepository.findManyByPublicationFormIds", () => {
    describe("success", () => {
        it("returns the naming of the publications behind the given form ids", async () => {
            // Arrange
            const naming = {
                publicationFormId,
                formKey: "ted:cn-19",
                kind: ProcedurePublicationKind.ConcessionNotice,
            };
            findManyMock.mockResolvedValue([naming]);

            // Act
            const records =
                await procedurePublicationReadOnlyRepository.findManyByPublicationFormIds(
                    [publicationFormId],
                );

            // Assert
            expect(findManyMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { publicationFormId: { in: [publicationFormId] } },
                }),
            );
            expect(records).toEqual([naming]);
        });
    });
});
