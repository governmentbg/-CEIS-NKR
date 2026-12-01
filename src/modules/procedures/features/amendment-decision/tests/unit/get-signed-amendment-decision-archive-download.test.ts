import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const {
    findDecisionByIdMock,
    canManageAmendmentDecisionMock,
    getSignedArchiveMock,
} = vi.hoisted(() => ({
    findDecisionByIdMock: vi.fn(),
    canManageAmendmentDecisionMock: vi.fn(),
    getSignedArchiveMock: vi.fn(),
}));

vi.mock("../../infrastructure/amendment-decision-repository", () => ({
    amendmentDecisionRepository: {
        findById: findDecisionByIdMock,
    },
}));

vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageAmendmentDecision: canManageAmendmentDecisionMock,
    },
}));

vi.mock(
    "../../application/get-signed-amendment-decision-archive/get-signed-amendment-decision-archive",
    () => ({
        getSignedAmendmentDecisionArchive: getSignedArchiveMock,
    }),
);

import { getSignedAmendmentDecisionArchiveDownload } from "../../application/get-signed-amendment-decision-archive/get-signed-amendment-decision-archive-download";

const amendmentDecisionId = createUuid();
const decision = { id: amendmentDecisionId };
const archive = { entries: [] };

beforeEach(() => {
    vi.clearAllMocks();
    findDecisionByIdMock.mockResolvedValue(decision);
    canManageAmendmentDecisionMock.mockResolvedValue(undefined);
    getSignedArchiveMock.mockResolvedValue(success(archive));
});

describe("getSignedAmendmentDecisionArchiveDownload", () => {
    describe("success", () => {
        it("authorizes the caller for the decision and returns its signed archive", async () => {
            // Arrange
            const requestedDecisionId = amendmentDecisionId;

            // Act
            const result =
                await getSignedAmendmentDecisionArchiveDownload(
                    requestedDecisionId,
                );

            // Assert
            expectSuccessResult(result);
            expect(result.value).toBe(archive);
            expect(canManageAmendmentDecisionMock).toHaveBeenCalledWith(
                decision,
            );
            expect(getSignedArchiveMock).toHaveBeenCalledWith(decision);
        });
    });

    describe("failure", () => {
        it("returns a not-found failure without authorizing when the decision does not exist", async () => {
            // Arrange
            findDecisionByIdMock.mockResolvedValue(null);

            // Act
            const result =
                await getSignedAmendmentDecisionArchiveDownload(
                    amendmentDecisionId,
                );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(canManageAmendmentDecisionMock).not.toHaveBeenCalled();
            expect(getSignedArchiveMock).not.toHaveBeenCalled();
        });
    });
});
