import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../concession-authorization-service", () => ({
    concessionAuthorizationService: { canManageConcession: vi.fn() },
}));
vi.mock("../../application/get-concession/get-concession", () => ({
    getConcession: vi.fn(),
}));
vi.mock(
    "../../application/create-concession-amendment/create-concession-amendment",
    () => ({ createConcessionAmendmentUseCase: vi.fn() }),
);

import { str } from "@/building-blocks/application/localization";
import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { createConcessionAmendmentUseCase } from "../../application/create-concession-amendment/create-concession-amendment";
import { createConcessionAmendmentAction } from "../../application/create-concession-amendment/create-concession-amendment.action";
import { getConcession } from "../../application/get-concession/get-concession";

const canManageConcessionMock = vi.mocked(
    concessionAuthorizationService.canManageConcession,
);
const getConcessionMock = vi.mocked(getConcession);
const createConcessionAmendmentUseCaseMock = vi.mocked(
    createConcessionAmendmentUseCase,
);

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("createConcessionAmendmentAction", () => {
    describe("failure", () => {
        it("rejects a concession id that is not a UUID before loading the concession", async () => {
            // Arrange
            const input = { concessionId: "not-a-uuid" };

            // Act
            const result = await createConcessionAmendmentAction(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(getConcessionMock).not.toHaveBeenCalled();
            expect(createConcessionAmendmentUseCaseMock).not.toHaveBeenCalled();
        });

        it("rejects a concession that does not exist", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(null);

            // Act
            const result = await createConcessionAmendmentAction({
                concessionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notFound,
            );
            expect(canManageConcessionMock).not.toHaveBeenCalled();
            expect(createConcessionAmendmentUseCaseMock).not.toHaveBeenCalled();
        });
    });
});
