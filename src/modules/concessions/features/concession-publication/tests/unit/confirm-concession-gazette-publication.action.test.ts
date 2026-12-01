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
    confirmConcessionGazettePublicationMock,
} = vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    canManageConcessionPublicationMock: vi.fn(),
    confirmConcessionGazettePublicationMock: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));

vi.mock("../../../../concession-authorization-service", () => ({
    concessionAuthorizationService: {
        canManageConcessionPublication: canManageConcessionPublicationMock,
    },
}));

vi.mock(
    "../../application/confirm-concession-gazette-publication/confirm-concession-gazette-publication",
    () => ({
        confirmConcessionGazettePublication:
            confirmConcessionGazettePublicationMock,
    }),
);

const { confirmConcessionGazettePublicationAction } = await import(
    "../../application/confirm-concession-gazette-publication/confirm-concession-gazette-publication.action"
);

const concessionPublicationId = createUuid();
const concessionId = createUuid();
const concedentOrganizationId = createUuid();
const stateGazetteIssueNumber = "42";
const stateGazetteIssueDate = new Date("2026-03-19T00:00:00.000Z");
const concessionPublication = { id: concessionPublicationId };
const concession = { id: concessionId, concedentOrganizationId };

beforeEach(() => {
    vi.clearAllMocks();
});

describe("confirmConcessionGazettePublicationAction", () => {
    describe("success", () => {
        it("confirms the publication with the gazette issue and revalidates the concession layout", async () => {
            // Arrange
            canManageConcessionPublicationMock.mockResolvedValue(
                success({ concessionPublication, concession }),
            );
            const confirmed = success();
            confirmConcessionGazettePublicationMock.mockResolvedValue(
                confirmed,
            );

            // Act
            const result = await confirmConcessionGazettePublicationAction({
                concessionPublicationId,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expectSuccessResult(result);
            expect(canManageConcessionPublicationMock).toHaveBeenCalledWith(
                concessionPublicationId,
            );
            expect(
                confirmConcessionGazettePublicationMock,
            ).toHaveBeenCalledWith({
                concessionPublication,
                concession,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/concessions/${concessionId}`,
                "layout",
            );
            expect(result).toBe(confirmed);
        });
    });

    describe("failure", () => {
        it("rejects a malformed publication id before authorizing", async () => {
            // Arrange
            const malformedId = "not-a-uuid";

            // Act
            const result = await confirmConcessionGazettePublicationAction({
                concessionPublicationId: malformedId,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(canManageConcessionPublicationMock).not.toHaveBeenCalled();
            expect(
                confirmConcessionGazettePublicationMock,
            ).not.toHaveBeenCalled();
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });

        it("returns the authorization failure without confirming the publication", async () => {
            // Arrange
            const forbidden = failure({
                kind: failureKind.state,
                messageKeyword: "forbidden",
            });
            canManageConcessionPublicationMock.mockResolvedValue(forbidden);

            // Act
            const result = await confirmConcessionGazettePublicationAction({
                concessionPublicationId,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expect(result).toBe(forbidden);
            expect(
                confirmConcessionGazettePublicationMock,
            ).not.toHaveBeenCalled();
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating the concession", async () => {
            // Arrange
            canManageConcessionPublicationMock.mockResolvedValue(
                success({ concessionPublication, concession }),
            );
            const rejected = failure({
                kind: failureKind.validation,
                messageKeyword: "gazette.issue.invalid",
            });
            confirmConcessionGazettePublicationMock.mockResolvedValue(rejected);

            // Act
            const result = await confirmConcessionGazettePublicationAction({
                concessionPublicationId,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expect(result).toBe(rejected);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
