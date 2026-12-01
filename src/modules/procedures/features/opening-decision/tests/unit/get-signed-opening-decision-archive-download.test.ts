import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import type { OpeningDecision } from "../../domain/opening-decision";

const {
    findOpeningDecisionMock,
    canManageOpeningDecisionMock,
    getSignedArchiveMock,
} = vi.hoisted(() => ({
    findOpeningDecisionMock: vi.fn(),
    canManageOpeningDecisionMock: vi.fn(),
    getSignedArchiveMock: vi.fn(),
}));

vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageOpeningDecision: canManageOpeningDecisionMock,
    },
}));
vi.mock("../../infrastructure/opening-decision-repository", () => ({
    openingDecisionRepository: { findById: findOpeningDecisionMock },
}));
vi.mock(
    "../../application/get-signed-opening-decision-archive/get-signed-opening-decision-archive",
    () => ({ getSignedOpeningDecisionArchive: getSignedArchiveMock }),
);

const { getSignedOpeningDecisionArchiveDownload } = await import(
    "../../application/get-signed-opening-decision-archive/get-signed-opening-decision-archive-download"
);

const openingDecisionId = createUuid();

beforeEach(() => {
    vi.clearAllMocks();
});

describe("getSignedOpeningDecisionArchiveDownload", () => {
    describe("failure", () => {
        it("reports a decision that does not exist without authorizing or building the archive", async () => {
            // Arrange
            findOpeningDecisionMock.mockResolvedValue(null);

            // Act
            const result =
                await getSignedOpeningDecisionArchiveDownload(
                    openingDecisionId,
                );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(canManageOpeningDecisionMock).not.toHaveBeenCalled();
            expect(getSignedArchiveMock).not.toHaveBeenCalled();
        });
    });

    describe("success", () => {
        it("authorizes management of the decision and returns its signed archive", async () => {
            // Arrange
            const openingDecision = {
                id: openingDecisionId,
            } as OpeningDecision;
            const archive = { entries: [] };
            findOpeningDecisionMock.mockResolvedValue(openingDecision);
            getSignedArchiveMock.mockResolvedValue(success(archive));

            // Act
            const result =
                await getSignedOpeningDecisionArchiveDownload(
                    openingDecisionId,
                );

            // Assert
            expectSuccessResult(result);
            expect(result.value).toBe(archive);
            expect(canManageOpeningDecisionMock).toHaveBeenCalledWith(
                openingDecision,
            );
            expect(getSignedArchiveMock).toHaveBeenCalledWith(openingDecision);
        });
    });
});
