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
    "../../application/publish-concession-amendment/publish-concession-amendment",
    () => ({ publishConcessionAmendment: vi.fn() }),
);

import { revalidatePath } from "next/cache";

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { getConcession } from "../../application/get-concession/get-concession";
import { publishConcessionAmendment } from "../../application/publish-concession-amendment/publish-concession-amendment";
import { publishConcessionAmendmentAction } from "../../application/publish-concession-amendment/publish-concession-amendment.action";

const revalidatePathMock = vi.mocked(revalidatePath);
const canManageConcessionMock = vi.mocked(
    concessionAuthorizationService.canManageConcession,
);
const getConcessionMock = vi.mocked(getConcession);
const getRequiredCurrentUserContextMock = vi.mocked(
    authorizationService.getRequiredCurrentUserContext,
);
const publishConcessionAmendmentMock = vi.mocked(publishConcessionAmendment);

const amendmentId = "019ee082-1de6-7000-a92b-01af505a2bb7";
const originalConcessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const concedentOrganizationId = "11111111-1111-7111-8111-111111111111";
const noticeAuthorEmail = "author@example.test";

function buildAmendment() {
    return {
        id: amendmentId,
        concedentOrganizationId,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    getRequiredCurrentUserContextMock.mockResolvedValue({
        email: noticeAuthorEmail,
    } as never);
});

describe("publishConcessionAmendmentAction", () => {
    describe("success", () => {
        it("publishes the amendment and revalidates both the amendment and the original concession", async () => {
            // Arrange
            const amendment = buildAmendment();
            getConcessionMock.mockResolvedValue(amendment as never);
            const outcome = {
                outcome: "submitted" as const,
                submissionId: "019ee082-1de6-7000-a92b-01af505a2bbc",
                originalConcessionId,
                awaitsGazetteConfirmation: false,
            };
            publishConcessionAmendmentMock.mockResolvedValue(success(outcome));

            // Act
            const result = await publishConcessionAmendmentAction({
                concessionId: amendmentId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual(outcome);
            expect(canManageConcessionMock).toHaveBeenCalledWith(amendment);
            expect(publishConcessionAmendmentMock).toHaveBeenCalledWith({
                concession: amendment,
                noticeAuthorEmail,
            });
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/concessions/${amendmentId}`,
                "layout",
            );
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/concessions/${originalConcessionId}`,
                "layout",
            );
        });

        it("returns a not-ready outcome without revalidating any page", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(buildAmendment() as never);
            const notReady = {
                outcome: "notReadyToPublish" as const,
                validation: { isValid: false },
            };
            publishConcessionAmendmentMock.mockResolvedValue(
                success(notReady) as never,
            );

            // Act
            const result = await publishConcessionAmendmentAction({
                concessionId: amendmentId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual(notReady);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("rejects a concession id that is not a UUID before loading the amendment", async () => {
            // Arrange
            const input = { concessionId: "not-a-uuid" };

            // Act
            const result = await publishConcessionAmendmentAction(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(getConcessionMock).not.toHaveBeenCalled();
            expect(publishConcessionAmendmentMock).not.toHaveBeenCalled();
        });

        it("rejects an amendment that does not exist", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(null);

            // Act
            const result = await publishConcessionAmendmentAction({
                concessionId: amendmentId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notFound,
            );
            expect(canManageConcessionMock).not.toHaveBeenCalled();
            expect(publishConcessionAmendmentMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating any page", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(buildAmendment() as never);
            const refusal = failure({
                kind: failureKind.state,
                messageKeyword: str.concessions.errors.notAnAmendment,
            });
            publishConcessionAmendmentMock.mockResolvedValue(refusal);

            // Act
            const result = await publishConcessionAmendmentAction({
                concessionId: amendmentId,
            });

            // Assert
            expect(result).toBe(refusal);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
