import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import type { OpeningDecision } from "../../domain/opening-decision";
import { OpeningDecisionAnnouncementType } from "../../domain/opening-decision-announcement-type";

const {
    getProcedureMock,
    updateMock,
    updateInitialDataMock,
    ensureInDraftStatusMock,
} = vi.hoisted(() => ({
    getProcedureMock: vi.fn(),
    updateMock: vi.fn(),
    updateInitialDataMock: vi.fn(),
    ensureInDraftStatusMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));
vi.mock("../../../procedure", () => ({ getProcedure: getProcedureMock }));
vi.mock("../../infrastructure/opening-decision-repository", () => ({
    openingDecisionRepository: { update: updateMock },
}));

const { updateOpeningDecisionInitialDataUseCase } = await import(
    "../../application/update-opening-decision-initial-data/update-opening-decision-initial-data"
);

const procedureId = createUuid();
const concedentOrganizationId = createUuid();
const input = {
    openingDecisionId: createUuid(),
    announcementType: OpeningDecisionAnnouncementType.ConcessionNotice,
    additionalLegalBasis: null,
    hasEntryConditions: false,
    entryConditions: [],
    additionalOperativeClauses: [],
};

function buildOpeningDecision(): OpeningDecision {
    return {
        id: input.openingDecisionId,
        procedureId,
        updateInitialData: updateInitialDataMock,
    } as unknown as OpeningDecision;
}

beforeEach(() => {
    vi.clearAllMocks();
    getProcedureMock.mockResolvedValue({
        id: procedureId,
        concedentOrganizationId,
        ensureInDraftStatus: ensureInDraftStatusMock,
    });
    ensureInDraftStatusMock.mockReturnValue(success());
    updateInitialDataMock.mockReturnValue(success());
});

describe("updateOpeningDecisionInitialDataUseCase", () => {
    describe("failure", () => {
        it("reports a procedure that no longer exists", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result = await updateOpeningDecisionInitialDataUseCase(
                buildOpeningDecision(),
                input,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(updateMock).not.toHaveBeenCalled();
        });

        it("returns the draft status failure for a procedure that is no longer a draft", async () => {
            // Arrange
            const draftFailure = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.notInDraftStatus,
            });
            ensureInDraftStatusMock.mockReturnValue(draftFailure);

            // Act
            const result = await updateOpeningDecisionInitialDataUseCase(
                buildOpeningDecision(),
                input,
            );

            // Assert
            expect(result).toBe(draftFailure);
            expect(updateInitialDataMock).not.toHaveBeenCalled();
            expect(updateMock).not.toHaveBeenCalled();
        });

        it("returns the domain failure without persisting the decision", async () => {
            // Arrange
            const updateFailure = failure({
                kind: failureKind.validation,
                messageKeyword: str.core.validation.invalid,
            });
            updateInitialDataMock.mockReturnValue(updateFailure);

            // Act
            const result = await updateOpeningDecisionInitialDataUseCase(
                buildOpeningDecision(),
                input,
            );

            // Assert
            expect(result).toBe(updateFailure);
            expect(updateMock).not.toHaveBeenCalled();
        });
    });

    describe("success", () => {
        it("applies the initial data, persists the decision and returns the procedure's location", async () => {
            // Arrange
            const openingDecision = buildOpeningDecision();

            // Act
            const result = await updateOpeningDecisionInitialDataUseCase(
                openingDecision,
                input,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                concedentOrganizationId,
                procedureId,
            });
            expect(updateInitialDataMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    announcementType: input.announcementType,
                    hasEntryConditions: input.hasEntryConditions,
                }),
            );
            expect(updateMock).toHaveBeenCalledWith(openingDecision);
        });
    });
});
