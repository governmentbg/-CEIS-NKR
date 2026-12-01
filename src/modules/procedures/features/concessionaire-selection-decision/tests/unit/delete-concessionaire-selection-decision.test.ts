import { beforeEach, describe, expect, it, vi } from "vitest";

import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const {
    deleteByIdIfDeletableMock,
    findIdsByScopeIdMock,
    deleteDocumentMock,
    writeLogMock,
} = vi.hoisted(() => ({
    deleteByIdIfDeletableMock: vi.fn(),
    findIdsByScopeIdMock: vi.fn(),
    deleteDocumentMock: vi.fn(),
    writeLogMock: vi.fn(),
}));

vi.mock("@/building-blocks/application-log", async (importOriginal) => ({
    ...(await importOriginal<
        typeof import("@/building-blocks/application-log")
    >()),
    prepareCurrentUserOperationLog: vi.fn(async () => writeLogMock),
}));

vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        executeInTransaction: vi.fn(<T>(work: () => Promise<T>) => work()),
    }),
);

vi.mock("@/building-blocks/document", () => ({
    documentService: {
        findIdsByScopeId: findIdsByScopeIdMock,
        deleteById: deleteDocumentMock,
    },
}));

vi.mock(
    "../../infrastructure/concessionaire-selection-decision-repository",
    () => ({
        concessionaireSelectionDecisionRepository: {
            deleteByIdIfDeletable: deleteByIdIfDeletableMock,
        },
    }),
);

import { deleteConcessionaireSelectionDecisionUseCase } from "../../application/delete-concessionaire-selection-decision/delete-concessionaire-selection-decision";
import { ConcessionaireSelectionDecisionKind } from "../../domain/concessionaire-selection-decision-kind";

const decisionId = createUuid();
const procedureId = createUuid();

function buildDecision(
    deletableResult = success(),
    kind: ConcessionaireSelectionDecisionKind = ConcessionaireSelectionDecisionKind.SecondRanked,
) {
    return {
        id: decisionId,
        procedureId,
        kind,
        ensureDeletable: vi.fn(() => deletableResult),
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    deleteByIdIfDeletableMock.mockResolvedValue(true);
    findIdsByScopeIdMock.mockResolvedValue([]);
    deleteDocumentMock.mockResolvedValue(undefined);
});

describe("deleteConcessionaireSelectionDecisionUseCase", () => {
    describe("success", () => {
        it.each([
            [
                ConcessionaireSelectionDecisionKind.FirstRanked,
                applicationLogOperationType.deleteSelectionDecision,
            ],
            [
                ConcessionaireSelectionDecisionKind.SecondRanked,
                applicationLogOperationType.deleteSecondRankSelectionDecision,
            ],
        ])(
            "deletes a %s decision together with its documents and logs it as %s",
            async (kind, operationType) => {
                // Arrange
                const decision = buildDecision(success(), kind);
                const documentIds = [createUuid(), createUuid()];
                findIdsByScopeIdMock.mockResolvedValue(documentIds);

                // Act
                const result =
                    await deleteConcessionaireSelectionDecisionUseCase(
                        decision as never,
                    );

                // Assert
                expectSuccessResult(result);
                expect(deleteByIdIfDeletableMock).toHaveBeenCalledWith(
                    decisionId,
                );
                expect(findIdsByScopeIdMock).toHaveBeenCalledWith(decisionId);
                expect(deleteDocumentMock.mock.calls.map(([id]) => id)).toEqual(
                    documentIds,
                );
                expect(prepareCurrentUserOperationLog).toHaveBeenCalledWith({
                    moduleType: applicationLogModuleType.procedure,
                    operationType,
                });
                expect(writeLogMock).toHaveBeenCalledWith({
                    procedureId,
                    decisionId,
                });
            },
        );
    });

    describe("failure", () => {
        it("returns the guard failure without deleting when the decision is not deletable", async () => {
            // Arrange
            const rejection = failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors
                        .concessionaireSelectionDecisionNotDeletable,
            });
            const decision = buildDecision(rejection);

            // Act
            const result = await deleteConcessionaireSelectionDecisionUseCase(
                decision as never,
            );

            // Assert
            expect(result).toBe(rejection);
            expect(deleteByIdIfDeletableMock).not.toHaveBeenCalled();
        });

        it("reports the decision as not deletable when it was signed after the guard ran", async () => {
            // Arrange
            deleteByIdIfDeletableMock.mockResolvedValue(false);
            const decision = buildDecision();

            // Act
            const result = await deleteConcessionaireSelectionDecisionUseCase(
                decision as never,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .concessionaireSelectionDecisionNotDeletable,
            );
            expect(findIdsByScopeIdMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });
});
