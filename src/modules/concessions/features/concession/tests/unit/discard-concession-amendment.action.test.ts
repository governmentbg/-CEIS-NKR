import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../concession-authorization-service", () => ({
    concessionAuthorizationService: { canManageConcession: vi.fn() },
}));
vi.mock("../../application/get-concession/get-concession", () => ({
    getConcession: vi.fn(),
}));
vi.mock(
    "../../application/discard-concession-amendment/discard-concession-amendment",
    () => ({ discardConcessionAmendmentUseCase: vi.fn() }),
);

import { str } from "@/building-blocks/application/localization";
import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { discardConcessionAmendmentUseCase } from "../../application/discard-concession-amendment/discard-concession-amendment";
import { discardConcessionAmendmentAction } from "../../application/discard-concession-amendment/discard-concession-amendment.action";
import { getConcession } from "../../application/get-concession/get-concession";

const canManageConcessionMock = vi.mocked(
    concessionAuthorizationService.canManageConcession,
);
const getConcessionMock = vi.mocked(getConcession);
const discardConcessionAmendmentUseCaseMock = vi.mocked(
    discardConcessionAmendmentUseCase,
);

const amendmentId = "019ee082-1de6-7000-a92b-01af505a2bb7";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("discardConcessionAmendmentAction", () => {
    describe("failure", () => {
        it("rejects an amendment id that is not a UUID before loading the amendment", async () => {
            // Arrange
            const input = { amendmentId: "not-a-uuid" };

            // Act
            const result = await discardConcessionAmendmentAction(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(getConcessionMock).not.toHaveBeenCalled();
            expect(
                discardConcessionAmendmentUseCaseMock,
            ).not.toHaveBeenCalled();
        });

        it("rejects an amendment that does not exist", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(null);

            // Act
            const result = await discardConcessionAmendmentAction({
                amendmentId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notFound,
            );
            expect(canManageConcessionMock).not.toHaveBeenCalled();
            expect(
                discardConcessionAmendmentUseCaseMock,
            ).not.toHaveBeenCalled();
        });
    });
});
