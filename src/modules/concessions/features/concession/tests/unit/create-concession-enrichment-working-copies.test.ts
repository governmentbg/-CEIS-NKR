import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { str } from "@/building-blocks/application/localization";
import { applicationLogActorContext } from "@/building-blocks/application-log";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { logger } from "@/building-blocks/infrastructure/logging";
import { createConcessionEnrichmentWorkingCopies } from "../../application/create-concession-enrichment-working-copies/create-concession-enrichment-working-copies";
import * as workingCopy from "../../application/create-concession-enrichment-working-copy/create-concession-enrichment-working-copy";
import { concessionReadOnlyRepository } from "../../infrastructure/concession-read-only-repository";

const actorUserId = "00000000-0000-7000-8000-000000000001";
const firstConcessionId = "019ee082-1de6-7000-a92b-01af505a2bb1";
const secondConcessionId = "019ee082-1de6-7000-a92b-01af505a2bb2";
const amendmentId = "019ee082-1de6-7000-a92b-01af505a2bb9";

describe("createConcessionEnrichmentWorkingCopies", () => {
    let findIdsMock: MockInstance<
        typeof concessionReadOnlyRepository.findIdsAwaitingEnrichmentWorkingCopy
    >;
    let createWorkingCopyMock: MockInstance<
        typeof workingCopy.createConcessionEnrichmentWorkingCopy
    >;

    beforeEach(() => {
        findIdsMock = vi
            .spyOn(
                concessionReadOnlyRepository,
                "findIdsAwaitingEnrichmentWorkingCopy",
            )
            .mockResolvedValue([firstConcessionId, secondConcessionId]);
        createWorkingCopyMock = vi
            .spyOn(workingCopy, "createConcessionEnrichmentWorkingCopy")
            .mockResolvedValue(success({ amendmentId }));
        vi.spyOn(logger, "warn").mockReturnValue();
        vi.spyOn(logger, "error").mockReturnValue();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe("success", () => {
        it("creates a working copy for every selected concession as the migration actor", async () => {
            // Arrange
            const actorsSeen: (string | undefined)[] = [];
            createWorkingCopyMock.mockImplementation(async () => {
                actorsSeen.push(
                    applicationLogActorContext.getCurrentActor()?.userId,
                );
                return success({ amendmentId });
            });

            // Act
            const run = await createConcessionEnrichmentWorkingCopies({
                actorUserId,
            });

            // Assert
            expect(run).toEqual({ createdCount: 2, failedConcessionIds: [] });
            expect(findIdsMock).toHaveBeenCalledTimes(1);
            expect(createWorkingCopyMock.mock.calls).toEqual([
                [firstConcessionId],
                [secondConcessionId],
            ]);
            expect(actorsSeen).toEqual([actorUserId, actorUserId]);
        });

        it("counts a refused concession as failed and goes on with the next", async () => {
            // Arrange
            const refusal = failure({
                kind: failureKind.state,
                messageKeyword: str.concessions.errors.notFound,
            });
            createWorkingCopyMock
                .mockResolvedValueOnce(refusal)
                .mockResolvedValueOnce(success({ amendmentId }));

            // Act
            const run = await createConcessionEnrichmentWorkingCopies({
                actorUserId,
            });

            // Assert
            expect(run).toEqual({
                createdCount: 1,
                failedConcessionIds: [firstConcessionId],
            });
            expect(logger.warn).toHaveBeenCalledWith(
                "legacy-concession-enrichment-copies.refused",
                {
                    concessionId: firstConcessionId,
                    messageKeyword: refusal.error.messageKeyword,
                },
            );
        });

        it("counts a concession that throws as failed and goes on with the next", async () => {
            // Arrange
            const error = new Error("database unavailable");
            createWorkingCopyMock
                .mockRejectedValueOnce(error)
                .mockResolvedValueOnce(success({ amendmentId }));

            // Act
            const run = await createConcessionEnrichmentWorkingCopies({
                actorUserId,
            });

            // Assert
            expect(run).toEqual({
                createdCount: 1,
                failedConcessionIds: [firstConcessionId],
            });
            expect(logger.error).toHaveBeenCalledWith(
                error,
                "legacy-concession-enrichment-copies.failed",
                { concessionId: firstConcessionId },
            );
        });
    });
});
