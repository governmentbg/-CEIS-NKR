import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock(
    "@/building-blocks/infrastructure/authorization",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/authorization")
        >()),
        authorizationService: { getRequiredCurrentUserContext: vi.fn() },
    }),
);
vi.mock("../../../../concession-authorization-service", () => ({
    concessionAuthorizationService: { canManageConcession: vi.fn() },
}));
vi.mock("../../application/get-concession/get-concession", () => ({
    getConcession: vi.fn(),
}));
vi.mock(
    "../../application/submit-concession-for-publication/submit-concession-for-publication",
    () => ({ submitConcessionForPublication: vi.fn() }),
);

import { str } from "@/building-blocks/application/localization";
import { failureKind } from "@/building-blocks/domain/result";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import { expectFailureResult } from "@/tests/default-assertions";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { getConcession } from "../../application/get-concession/get-concession";
import { submitConcessionForPublication } from "../../application/submit-concession-for-publication/submit-concession-for-publication";
import { submitConcessionForPublicationAction } from "../../application/submit-concession-for-publication/submit-concession-for-publication.action";

const canManageConcessionMock = vi.mocked(
    concessionAuthorizationService.canManageConcession,
);
const getConcessionMock = vi.mocked(getConcession);
const getRequiredCurrentUserContextMock = vi.mocked(
    authorizationService.getRequiredCurrentUserContext,
);
const submitConcessionForPublicationMock = vi.mocked(
    submitConcessionForPublication,
);

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("submitConcessionForPublicationAction", () => {
    describe("failure", () => {
        it("rejects a concession id that is not a UUID before loading the concession", async () => {
            // Arrange
            const input = { concessionId: "not-a-uuid" };

            // Act
            const result = await submitConcessionForPublicationAction(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(getConcessionMock).not.toHaveBeenCalled();
            expect(getRequiredCurrentUserContextMock).not.toHaveBeenCalled();
            expect(submitConcessionForPublicationMock).not.toHaveBeenCalled();
        });

        it("rejects a concession that does not exist", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(null);
            getRequiredCurrentUserContextMock.mockResolvedValue({
                email: "author@example.test",
            } as never);

            // Act
            const result = await submitConcessionForPublicationAction({
                concessionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notFound,
            );
            expect(canManageConcessionMock).not.toHaveBeenCalled();
            expect(submitConcessionForPublicationMock).not.toHaveBeenCalled();
        });
    });
});
