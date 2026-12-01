import { beforeEach, describe, expect, it, vi } from "vitest";

const { databaseClientMock } = vi.hoisted(() => ({
    databaseClientMock: {
        concessionPublication: {
            findUnique: vi.fn(),
            findFirst: vi.fn(),
        },
        $queryRaw: vi.fn(),
    },
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    getDatabaseClient: () => databaseClientMock,
}));

import { createUuid } from "@/building-blocks/domain/ids";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";
import { ConcessionPublicationStatus } from "../../domain/concession-publication-status";
import { concessionPublicationRepository } from "../../infrastructure/concession-publication-repository";

const publicationId = createUuid();
const concessionId = createUuid();
const publicationFormId = createUuid();

const publicationRow = {
    id: publicationId,
    concessionId,
    publicationFormId,
    formKey: ConcessionPublicationFormKey.BgZkAwardNotice,
    kind: ConcessionPublicationKind.AwardNotice,
    status: ConcessionPublicationStatus.Draft,
    correctsPublicationId: null,
    noticeIdentifier: null,
    publicationNumber: null,
    publishedAt: null,
    stateGazetteIssueNumber: null,
    stateGazetteIssueDate: null,
    stateGazetteIssueDeferredAt: null,
    modificationGround: null,
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe("concessionPublicationRepository", () => {
    describe("success", () => {
        it("returns null without rereading the publication when no row is locked by id", async () => {
            // Arrange
            databaseClientMock.$queryRaw.mockResolvedValue([]);

            // Act
            const publication =
                await concessionPublicationRepository.findByIdForUpdate(
                    publicationId,
                );

            // Assert
            expect(publication).toBeNull();
            expect(
                databaseClientMock.concessionPublication.findUnique,
            ).not.toHaveBeenCalled();
        });

        it("returns the publication reread once its row is locked by id", async () => {
            // Arrange
            databaseClientMock.$queryRaw.mockResolvedValue([
                { id: publicationId },
            ]);
            databaseClientMock.concessionPublication.findUnique.mockResolvedValue(
                publicationRow,
            );

            // Act
            const publication =
                await concessionPublicationRepository.findByIdForUpdate(
                    publicationId,
                );

            // Assert
            expect(publication?.id).toBe(publicationId);
            expect(
                databaseClientMock.concessionPublication.findUnique,
            ).toHaveBeenCalledWith({ where: { id: publicationId } });
        });

        it("returns null when the locked row is gone by the time it is reread", async () => {
            // Arrange
            databaseClientMock.$queryRaw.mockResolvedValue([
                { id: publicationId },
            ]);
            databaseClientMock.concessionPublication.findUnique.mockResolvedValue(
                null,
            );

            // Act
            const publication =
                await concessionPublicationRepository.findByIdForUpdate(
                    publicationId,
                );

            // Assert
            expect(publication).toBeNull();
        });

        it("returns null when no publication belongs to the publication form", async () => {
            // Arrange
            databaseClientMock.concessionPublication.findUnique.mockResolvedValue(
                null,
            );

            // Act
            const publication =
                await concessionPublicationRepository.findByPublicationFormId(
                    publicationFormId,
                );

            // Assert
            expect(publication).toBeNull();
        });

        it("returns the publication that belongs to the publication form", async () => {
            // Arrange
            databaseClientMock.concessionPublication.findUnique.mockResolvedValue(
                publicationRow,
            );

            // Act
            const publication =
                await concessionPublicationRepository.findByPublicationFormId(
                    publicationFormId,
                );

            // Assert
            expect(publication?.id).toBe(publicationId);
            expect(
                databaseClientMock.concessionPublication.findUnique,
            ).toHaveBeenCalledWith({ where: { publicationFormId } });
        });

        it("returns null without rereading the publication when no row is locked by form", async () => {
            // Arrange
            databaseClientMock.$queryRaw.mockResolvedValue([]);

            // Act
            const publication =
                await concessionPublicationRepository.findByPublicationFormIdForUpdate(
                    publicationFormId,
                );

            // Assert
            expect(publication).toBeNull();
            expect(
                databaseClientMock.concessionPublication.findUnique,
            ).not.toHaveBeenCalled();
        });

        it("returns the publication reread once its row is locked by form", async () => {
            // Arrange
            databaseClientMock.$queryRaw.mockResolvedValue([
                { id: publicationId },
            ]);
            databaseClientMock.concessionPublication.findUnique.mockResolvedValue(
                publicationRow,
            );

            // Act
            const publication =
                await concessionPublicationRepository.findByPublicationFormIdForUpdate(
                    publicationFormId,
                );

            // Assert
            expect(publication?.id).toBe(publicationId);
            expect(
                databaseClientMock.concessionPublication.findUnique,
            ).toHaveBeenCalledWith({ where: { publicationFormId } });
        });

        it("returns the first publication of a concession", async () => {
            // Arrange
            databaseClientMock.concessionPublication.findFirst.mockResolvedValue(
                publicationRow,
            );

            // Act
            const publication =
                await concessionPublicationRepository.findByConcessionId(
                    concessionId,
                );

            // Assert
            expect(publication?.id).toBe(publicationId);
            expect(
                databaseClientMock.concessionPublication.findFirst,
            ).toHaveBeenCalledWith({ where: { concessionId } });
        });

        it("returns null when the concession has no publication", async () => {
            // Arrange
            databaseClientMock.concessionPublication.findFirst.mockResolvedValue(
                null,
            );

            // Act
            const publication =
                await concessionPublicationRepository.findByConcessionId(
                    concessionId,
                );

            // Assert
            expect(publication).toBeNull();
        });
    });
});
