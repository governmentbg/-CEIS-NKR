import { beforeEach, describe, expect, it, vi } from "vitest";

const { databaseClientMock } = vi.hoisted(() => ({
    databaseClientMock: {
        concessionPublication: {
            findFirst: vi.fn(),
        },
    },
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    getDatabaseClient: () => databaseClientMock,
}));

import { createUuid } from "@/building-blocks/domain/ids";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";
import { ConcessionPublicationStatus } from "../../domain/concession-publication-status";
import { concessionPublicationReadOnlyRepository } from "../../infrastructure/concession-publication-read-only-repository";

const concessionId = createUuid();

const noticeRow = {
    id: createUuid(),
    concessionId,
    publicationFormId: createUuid(),
    formKey: ConcessionPublicationFormKey.BgZkAwardNotice,
    status: ConcessionPublicationStatus.Submitted,
    stateGazetteIssueNumber: null,
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe("concessionPublicationReadOnlyRepository", () => {
    describe("success", () => {
        it("returns null when the concession has no award notice", async () => {
            // Arrange
            databaseClientMock.concessionPublication.findFirst.mockResolvedValue(
                null,
            );

            // Act
            const notice =
                await concessionPublicationReadOnlyRepository.findAwardNoticeByConcessionId(
                    concessionId,
                );

            // Assert
            expect(notice).toBeNull();
            expect(
                databaseClientMock.concessionPublication.findFirst,
            ).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: {
                        concessionId,
                        kind: ConcessionPublicationKind.AwardNotice,
                    },
                }),
            );
        });

        it("returns the award notice of the concession", async () => {
            // Arrange
            databaseClientMock.concessionPublication.findFirst.mockResolvedValue(
                noticeRow,
            );

            // Act
            const notice =
                await concessionPublicationReadOnlyRepository.findAwardNoticeByConcessionId(
                    concessionId,
                );

            // Assert
            expect(notice).toEqual(noticeRow);
        });

        it("returns null when the concession has no amendment notice", async () => {
            // Arrange
            databaseClientMock.concessionPublication.findFirst.mockResolvedValue(
                null,
            );

            // Act
            const notice =
                await concessionPublicationReadOnlyRepository.findAmendmentNoticeByConcessionId(
                    concessionId,
                );

            // Assert
            expect(notice).toBeNull();
            expect(
                databaseClientMock.concessionPublication.findFirst,
            ).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: {
                        concessionId,
                        kind: ConcessionPublicationKind.AmendmentNotice,
                    },
                }),
            );
        });

        it("returns the amendment notice of the concession", async () => {
            // Arrange
            databaseClientMock.concessionPublication.findFirst.mockResolvedValue(
                noticeRow,
            );

            // Act
            const notice =
                await concessionPublicationReadOnlyRepository.findAmendmentNoticeByConcessionId(
                    concessionId,
                );

            // Assert
            expect(notice).toEqual(noticeRow);
        });
    });
});
