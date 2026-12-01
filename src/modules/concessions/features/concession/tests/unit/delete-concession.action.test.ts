import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("../../../../concession-authorization-service", () => ({
    concessionAuthorizationService: { canManageConcession: vi.fn() },
}));
vi.mock("../../application/get-concession/get-concession", () => ({
    getConcession: vi.fn(),
}));
vi.mock("../../application/delete-concession/delete-concession", () => ({
    deleteConcession: vi.fn(),
}));

import { revalidatePath } from "next/cache";

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { deleteConcession } from "../../application/delete-concession/delete-concession";
import { deleteConcessionAction } from "../../application/delete-concession/delete-concession.action";
import { getConcession } from "../../application/get-concession/get-concession";

const revalidatePathMock = vi.mocked(revalidatePath);
const canManageConcessionMock = vi.mocked(
    concessionAuthorizationService.canManageConcession,
);
const getConcessionMock = vi.mocked(getConcession);
const deleteConcessionMock = vi.mocked(deleteConcession);

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("deleteConcessionAction", () => {
    describe("failure", () => {
        it("rejects a concession id that is not a UUID before loading the concession", async () => {
            // Arrange
            const input = { concessionId: "not-a-uuid" };

            // Act
            const result = await deleteConcessionAction(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(getConcessionMock).not.toHaveBeenCalled();
            expect(deleteConcessionMock).not.toHaveBeenCalled();
        });

        it("rejects a concession that does not exist", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(null);

            // Act
            const result = await deleteConcessionAction({ concessionId });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notFound,
            );
            expect(canManageConcessionMock).not.toHaveBeenCalled();
            expect(deleteConcessionMock).not.toHaveBeenCalled();
        });

        it("returns the use case refusal without revalidating any page", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue({
                id: concessionId,
                concedentOrganizationId: "11111111-1111-7111-8111-111111111111",
            } as never);
            const refusal = failure({
                kind: failureKind.state,
                messageKeyword: str.concessions.errors.notInDraftStatus,
            });
            deleteConcessionMock.mockResolvedValue(refusal);

            // Act
            const result = await deleteConcessionAction({ concessionId });

            // Assert
            expect(result).toBe(refusal);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
