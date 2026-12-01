import { describe, expect, it } from "vitest";

import {
    attachPublishedZpbForm,
    createPublishedTerminationInfo,
    createReadyForSignTerminationInfo,
} from "../../../../../concessions/features/concession-termination-info/tests/integration/concession-termination-info-initial-data-factory";
import { concessionTerminationInfoTestingRepository } from "../../../../../concessions/features/concession-termination-info/tests/integration/concession-termination-info-testing-repository";
import { publicConcessionDetailReadOnlyRepository } from "../../infrastructure/public-concession-detail-read-only-repository";

describe("publicConcessionDetailReadOnlyRepository.findPublishedTerminationInfoById", () => {
    describe("success", () => {
        it("returns the published record of a public concession", async () => {
            // Arrange
            const { concessionId, terminationInfoId } =
                await createPublishedTerminationInfo();
            const row =
                await concessionTerminationInfoTestingRepository.findById(
                    terminationInfoId,
                );

            // Act
            const result =
                await publicConcessionDetailReadOnlyRepository.findPublishedTerminationInfoById(
                    concessionId,
                );

            // Assert
            expect(result).toEqual({
                id: terminationInfoId,
                publishedAt: row?.publishedAt,
            });
        });

        it("returns null for an unpublished record", async () => {
            // Arrange
            const { concessionId } = await createReadyForSignTerminationInfo();
            await attachPublishedZpbForm({ concessionId, values: {} });

            // Act
            const result =
                await publicConcessionDetailReadOnlyRepository.findPublishedTerminationInfoById(
                    concessionId,
                );

            // Assert
            expect(result).toBeNull();
        });
    });
});
