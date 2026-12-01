import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const {
    revalidatePathMock,
    canManageConcessionPublicationMock,
    withdrawConcessionPublicationMock,
} = vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    canManageConcessionPublicationMock: vi.fn(),
    withdrawConcessionPublicationMock: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));

vi.mock("../../../../concession-authorization-service", () => ({
    concessionAuthorizationService: {
        canManageConcessionPublication: canManageConcessionPublicationMock,
    },
}));

vi.mock(
    "../../application/withdraw-concession-publication/withdraw-concession-publication",
    () => ({
        withdrawConcessionPublication: withdrawConcessionPublicationMock,
    }),
);

const { withdrawConcessionPublicationAction } = await import(
    "../../application/withdraw-concession-publication/withdraw-concession-publication.action"
);

const concessionPublicationId = createUuid();
const concessionId = createUuid();
const concedentOrganizationId = createUuid();
const concessionPublication = { id: concessionPublicationId };
const concession = { id: concessionId, concedentOrganizationId };

beforeEach(() => {
    vi.clearAllMocks();
});

describe("withdrawConcessionPublicationAction", () => {
    describe("success", () => {
        it("withdraws the publication and revalidates the concession layout", async () => {
            // Arrange
            canManageConcessionPublicationMock.mockResolvedValue(
                success({ concessionPublication, concession }),
            );
            const withdrawn = success();
            withdrawConcessionPublicationMock.mockResolvedValue(withdrawn);

            // Act
            const result = await withdrawConcessionPublicationAction({
                concessionPublicationId,
            });

            // Assert
            expectSuccessResult(result);
            expect(canManageConcessionPublicationMock).toHaveBeenCalledWith(
                concessionPublicationId,
            );
            expect(withdrawConcessionPublicationMock).toHaveBeenCalledWith({
                concessionPublication,
                concession,
            });
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/concessions/${concessionId}`,
                "layout",
            );
            expect(result).toBe(withdrawn);
        });
    });

    describe("failure", () => {
        it("rejects a malformed publication id before authorizing", async () => {
            // Arrange
            const malformedId = "not-a-uuid";

            // Act
            const result = await withdrawConcessionPublicationAction({
                concessionPublicationId: malformedId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(canManageConcessionPublicationMock).not.toHaveBeenCalled();
            expect(withdrawConcessionPublicationMock).not.toHaveBeenCalled();
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });

        it("returns the authorization failure without withdrawing", async () => {
            // Arrange
            const forbidden = failure({
                kind: failureKind.state,
                messageKeyword: "forbidden",
            });
            canManageConcessionPublicationMock.mockResolvedValue(forbidden);

            // Act
            const result = await withdrawConcessionPublicationAction({
                concessionPublicationId,
            });

            // Assert
            expect(result).toBe(forbidden);
            expect(withdrawConcessionPublicationMock).not.toHaveBeenCalled();
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating the concession", async () => {
            // Arrange
            canManageConcessionPublicationMock.mockResolvedValue(
                success({ concessionPublication, concession }),
            );
            const rejected = failure({
                kind: failureKind.state,
                messageKeyword: "publication.withdraw.blocked",
            });
            withdrawConcessionPublicationMock.mockResolvedValue(rejected);

            // Act
            const result = await withdrawConcessionPublicationAction({
                concessionPublicationId,
            });

            // Assert
            expect(result).toBe(rejected);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
