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
import { procedurePublicationRepository } from "../../infrastructure/procedure-publication-repository";

const findUniqueMock = vi.fn();
const queryRawMock = vi.fn();

const publicationId = createUuid();
const publicationFormId = createUuid();
const procedureId = createUuid();

function publicationRow() {
    return {
        id: publicationId,
        procedureId,
        publicationFormId,
        formKey: "ted:cn-19",
        kind: ProcedurePublicationKind.ConcessionNotice,
        status: "DRAFT",
        correctsPublicationId: null,
        noticeIdentifier: null,
        publicationNumber: null,
        publishedAt: null,
        stateGazetteIssueNumber: null,
        stateGazetteIssueDate: null,
        stateGazetteIssueDeferredAt: null,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    queryRawMock.mockResolvedValue([]);
    vi.mocked(getDatabaseClient).mockReturnValue({
        procedurePublication: {
            findUnique: findUniqueMock,
        },
        $queryRaw: queryRawMock,
    } as never);
});

describe("procedurePublicationRepository.findById", () => {
    describe("success", () => {
        it("returns null when no publication has the id", async () => {
            // Arrange
            findUniqueMock.mockResolvedValue(null);

            // Act
            const link =
                await procedurePublicationRepository.findById(publicationId);

            // Assert
            expect(findUniqueMock).toHaveBeenCalledWith({
                where: { id: publicationId },
            });
            expect(link).toBeNull();
        });
    });
});

describe("procedurePublicationRepository.findByIdForUpdate", () => {
    describe("success", () => {
        it("returns null without reading the row when no row is locked for the id", async () => {
            // Arrange
            queryRawMock.mockResolvedValue([]);

            // Act
            const link =
                await procedurePublicationRepository.findByIdForUpdate(
                    publicationId,
                );

            // Assert
            expect(link).toBeNull();
            expect(findUniqueMock).not.toHaveBeenCalled();
        });

        it("returns null when the locked row can no longer be fetched", async () => {
            // Arrange
            queryRawMock.mockResolvedValue([{ id: publicationId }]);
            findUniqueMock.mockResolvedValue(null);

            // Act
            const link =
                await procedurePublicationRepository.findByIdForUpdate(
                    publicationId,
                );

            // Assert
            expect(findUniqueMock).toHaveBeenCalledWith({
                where: { id: publicationId },
            });
            expect(link).toBeNull();
        });

        it("returns the publication fetched after its row is locked", async () => {
            // Arrange
            queryRawMock.mockResolvedValue([{ id: publicationId }]);
            findUniqueMock.mockResolvedValue(publicationRow());

            // Act
            const link =
                await procedurePublicationRepository.findByIdForUpdate(
                    publicationId,
                );

            // Assert
            expect(link?.id).toBe(publicationId);
            expect(link?.publicationFormId).toBe(publicationFormId);
        });
    });
});

describe("procedurePublicationRepository.findByPublicationFormId", () => {
    describe("success", () => {
        it("returns null when no publication links the publication form", async () => {
            // Arrange
            findUniqueMock.mockResolvedValue(null);

            // Act
            const link =
                await procedurePublicationRepository.findByPublicationFormId(
                    publicationFormId,
                );

            // Assert
            expect(findUniqueMock).toHaveBeenCalledWith({
                where: { publicationFormId },
            });
            expect(link).toBeNull();
        });
    });
});

describe("procedurePublicationRepository.findByPublicationFormIdForUpdate", () => {
    describe("success", () => {
        it("returns null without reading the row when no row is locked for the form", async () => {
            // Arrange
            queryRawMock.mockResolvedValue([]);

            // Act
            const link =
                await procedurePublicationRepository.findByPublicationFormIdForUpdate(
                    publicationFormId,
                );

            // Assert
            expect(link).toBeNull();
            expect(findUniqueMock).not.toHaveBeenCalled();
        });
    });
});
