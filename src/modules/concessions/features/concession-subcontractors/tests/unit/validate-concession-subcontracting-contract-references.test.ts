import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
    "../../infrastructure/concession-subcontracting-read-only-repository",
    () => ({
        concessionSubcontractingReadOnlyRepository: {
            findViewByConcessionId: vi.fn(),
        },
    }),
);

import { str } from "@/building-blocks/application/localization";
import { expectFailureResult } from "@/tests/default-assertions";
import { validateConcessionSubcontractingContractReferences } from "../../application/validate-concession-subcontracting-contract-references";
import { concessionSubcontractingReadOnlyRepository } from "../../infrastructure/concession-subcontracting-read-only-repository";

const findViewMock = vi.mocked(
    concessionSubcontractingReadOnlyRepository.findViewByConcessionId,
);

const concessionId = "11111111-1111-7111-8111-111111111111";
const activityId = "22222222-2222-7222-8222-222222222222";
const unknownActivityId = "44444444-4444-7444-8444-444444444444";

beforeEach(() => {
    findViewMock.mockReset();
    findViewMock.mockResolvedValue({
        activities: [{ id: activityId }],
    } as never);
});

describe("validateConcessionSubcontractingContractReferences", () => {
    describe("failure", () => {
        it("rejects an activity reference that the concession does not carry", async () => {
            // Arrange
            const activityIds = [activityId, unknownActivityId];

            // Act
            const result =
                await validateConcessionSubcontractingContractReferences(
                    concessionId,
                    activityIds,
                );

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors
                    .subcontractingContractActivityReferenceInvalid,
            );
            expect(result.error.issues).toEqual([
                {
                    path: ["activityIds"],
                    messageKeyword:
                        str.concessions.errors
                            .subcontractingContractActivityReferenceInvalid,
                },
            ]);
        });
    });
});
