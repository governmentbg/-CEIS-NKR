import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";

const { findPublishedByProcedureIdMock } = vi.hoisted(() => ({
    findPublishedByProcedureIdMock: vi.fn(),
}));

vi.mock(
    "../../infrastructure/procedure-publication-read-only-repository",
    () => ({
        procedurePublicationReadOnlyRepository: {
            findPublishedByProcedureId: findPublishedByProcedureIdMock,
        },
    }),
);

const { getPublishedProcedureNotices } = await import(
    "../../application/get-published-procedure-notices/get-published-procedure-notices"
);

const procedureId = createUuid();
const publishedAt = new Date("2026-03-01T00:00:00.000Z");

function publishedRow(
    kind: ProcedurePublicationKind,
    publicationNumber: string,
) {
    return {
        kind,
        noticeIdentifier: null,
        publicationNumber,
        publishedAt,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("getPublishedProcedureNotices", () => {
    describe("success", () => {
        it("returns the concession notice as the opening notice and the corrigenda as correction notices", async () => {
            // Arrange
            const openingRow = publishedRow(
                ProcedurePublicationKind.ConcessionNotice,
                "2026-CN-0001",
            );
            const firstCorrigendum = publishedRow(
                ProcedurePublicationKind.Corrigendum,
                "2026-CN-0002",
            );
            const secondCorrigendum = publishedRow(
                ProcedurePublicationKind.Corrigendum,
                "2026-CN-0003",
            );
            findPublishedByProcedureIdMock.mockResolvedValue([
                openingRow,
                firstCorrigendum,
                secondCorrigendum,
            ]);

            // Act
            const notices = await getPublishedProcedureNotices(procedureId);

            // Assert
            expect(findPublishedByProcedureIdMock).toHaveBeenCalledWith(
                procedureId,
            );
            expect(notices).toEqual({
                openingNotice: openingRow,
                correctionNotices: [firstCorrigendum, secondCorrigendum],
            });
        });

        it("returns no opening notice when only corrigenda are published", async () => {
            // Arrange
            const corrigendum = publishedRow(
                ProcedurePublicationKind.Corrigendum,
                "2026-CN-0002",
            );
            findPublishedByProcedureIdMock.mockResolvedValue([corrigendum]);

            // Act
            const notices = await getPublishedProcedureNotices(procedureId);

            // Assert
            expect(notices).toEqual({
                openingNotice: null,
                correctionNotices: [corrigendum],
            });
        });

        it("returns no notices when nothing is published", async () => {
            // Arrange
            findPublishedByProcedureIdMock.mockResolvedValue([]);

            // Act
            const notices = await getPublishedProcedureNotices(procedureId);

            // Assert
            expect(notices).toEqual({
                openingNotice: null,
                correctionNotices: [],
            });
        });
    });
});
