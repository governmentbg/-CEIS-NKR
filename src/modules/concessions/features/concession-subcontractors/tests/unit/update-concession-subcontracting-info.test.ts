import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../application/find-or-create-concession-subcontracting", () => ({
    findOrCreateConcessionSubcontracting: vi.fn(),
}));
vi.mock("../../infrastructure/concession-subcontracting-repository", () => ({
    concessionSubcontractingRepository: { save: vi.fn() },
}));
vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { findOrCreateConcessionSubcontracting } from "../../application/find-or-create-concession-subcontracting";
import { updateConcessionSubcontractingInfo } from "../../application/update-concession-subcontracting-info/update-concession-subcontracting-info";
import { concessionSubcontractingRepository } from "../../infrastructure/concession-subcontracting-repository";

const findOrCreateMock = vi.mocked(findOrCreateConcessionSubcontracting);
const repositoryUpdateMock = vi.mocked(concessionSubcontractingRepository.save);

const concessionId = "11111111-1111-7111-8111-111111111111";

const enrichedConcession = {
    ensureNotAwaitingEnrichment: () => success(),
} as never;

const awaitingEnrichmentFailure = failure({
    kind: failureKind.state,
    messageKeyword: str.common.migratedRecord.errors.awaitingEnrichment,
});

const concessionAwaitingEnrichment = {
    ensureNotAwaitingEnrichment: () => awaitingEnrichmentFailure,
} as never;

describe("updateConcessionSubcontractingInfo", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe("failure", () => {
        it("refuses a migrated concession awaiting enrichment without touching its subcontracting", async () => {
            // Arrange
            const input = { concessionId } as never;

            // Act
            const result = await updateConcessionSubcontractingInfo(
                concessionAwaitingEnrichment,
                input,
            );

            // Assert
            expect(result).toEqual(awaitingEnrichmentFailure);
            expect(findOrCreateMock).not.toHaveBeenCalled();
            expect(repositoryUpdateMock).not.toHaveBeenCalled();
        });

        it("returns the find-or-create failure without updating the subcontracting", async () => {
            // Arrange
            const findOrCreateFailure = failure({
                kind: failureKind.notFound,
                messageKeyword: str.concessions.errors.notFound,
            });
            findOrCreateMock.mockResolvedValue(findOrCreateFailure);
            const input = { concessionId } as never;

            // Act
            const result = await updateConcessionSubcontractingInfo(
                enrichedConcession,
                input,
            );

            // Assert
            expect(result).toEqual(findOrCreateFailure);
            expect(findOrCreateMock).toHaveBeenCalledWith(concessionId);
            expect(repositoryUpdateMock).not.toHaveBeenCalled();
        });
    });
});
