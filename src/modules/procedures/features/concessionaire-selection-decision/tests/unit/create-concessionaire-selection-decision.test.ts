import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const {
    applicationLogWriteMock,
    isUniqueConstraintViolationMock,
    findByProcedureIdAndKindMock,
    createDecisionMock,
} = vi.hoisted(() => ({
    applicationLogWriteMock: vi.fn(),
    isUniqueConstraintViolationMock: vi.fn(),
    findByProcedureIdAndKindMock: vi.fn(),
    createDecisionMock: vi.fn(),
}));

vi.mock("@/building-blocks/application-log", async (importOriginal) => ({
    ...(await importOriginal<
        typeof import("@/building-blocks/application-log")
    >()),
    prepareCurrentUserOperationLog: vi.fn(async () => applicationLogWriteMock),
}));

vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        executeInTransaction: vi.fn(<T>(work: () => Promise<T>) => work()),
        isUniqueConstraintViolation: isUniqueConstraintViolationMock,
    }),
);

vi.mock(
    "../../infrastructure/concessionaire-selection-decision-repository",
    () => ({
        concessionaireSelectionDecisionRepository: {
            findByProcedureIdAndKind: findByProcedureIdAndKindMock,
            create: createDecisionMock,
        },
    }),
);

import { createConcessionaireSelectionDecisionUseCase } from "../../application/create-concessionaire-selection-decision/create-concessionaire-selection-decision";
import { ConcessionaireSelectionDecisionKind } from "../../domain/concessionaire-selection-decision-kind";

const procedureId = createUuid();

function buildProcedure(evaluationResult = success()) {
    return {
        id: procedureId,
        ensureOpen: vi.fn(() => evaluationResult),
    };
}

function buildSignedFirstRankedDecision(signedResult = success()) {
    return {
        ensureSigned: vi.fn(() => signedResult),
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    isUniqueConstraintViolationMock.mockReturnValue(false);
    findByProcedureIdAndKindMock.mockResolvedValue(null);
    createDecisionMock.mockResolvedValue(undefined);
});

describe("createConcessionaireSelectionDecisionUseCase", () => {
    describe("success", () => {
        it("creates the first-ranked decision of an open procedure and logs its creation", async () => {
            // Arrange
            const procedure = buildProcedure();

            // Act
            const result = await createConcessionaireSelectionDecisionUseCase(
                procedure as never,
                ConcessionaireSelectionDecisionKind.FirstRanked,
            );

            // Assert
            expectSuccessResult(result);
            const [persisted] = createDecisionMock.mock.calls[0];
            expect(persisted.id).toBe(
                result.value.concessionaireSelectionDecisionId,
            );
            expect(applicationLogWriteMock).toHaveBeenCalledWith({
                procedureId,
                decisionId: result.value.concessionaireSelectionDecisionId,
            });
        });

        it("creates the second-ranked decision once the signed first-ranked decision exists", async () => {
            // Arrange
            const procedure = buildProcedure();
            findByProcedureIdAndKindMock
                .mockResolvedValueOnce(null)
                .mockResolvedValueOnce(buildSignedFirstRankedDecision());

            // Act
            const result = await createConcessionaireSelectionDecisionUseCase(
                procedure as never,
                ConcessionaireSelectionDecisionKind.SecondRanked,
            );

            // Assert
            expectSuccessResult(result);
            expect(createDecisionMock).toHaveBeenCalledTimes(1);
        });
    });

    describe("failure", () => {
        it("returns the open-procedure failure when the procedure is not open", async () => {
            // Arrange
            const rejection = {
                isSuccess: false as const,
                error: {
                    kind: failureKind.state,
                    messageKeyword: str.procedures.errors.notFound,
                },
            };
            const procedure = buildProcedure(rejection as never);

            // Act
            const result = await createConcessionaireSelectionDecisionUseCase(
                procedure as never,
                ConcessionaireSelectionDecisionKind.FirstRanked,
            );

            // Assert
            expect(result).toBe(rejection);
            expect(createDecisionMock).not.toHaveBeenCalled();
        });

        it("returns an already-exists failure when a decision of the same kind is already present", async () => {
            // Arrange
            findByProcedureIdAndKindMock.mockResolvedValue({
                id: createUuid(),
            });

            // Act
            const result = await createConcessionaireSelectionDecisionUseCase(
                buildProcedure() as never,
                ConcessionaireSelectionDecisionKind.FirstRanked,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors
                    .concessionaireSelectionDecisionAlreadyExists,
            );
            expect(createDecisionMock).not.toHaveBeenCalled();
        });

        it("refuses a second-ranked decision while no first-ranked decision exists", async () => {
            // Act
            const result = await createConcessionaireSelectionDecisionUseCase(
                buildProcedure() as never,
                ConcessionaireSelectionDecisionKind.SecondRanked,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors
                    .concessionaireSelectionDecisionNotSignedYet,
            );
            expect(createDecisionMock).not.toHaveBeenCalled();
        });

        it("refuses a second-ranked decision while the first-ranked decision is not signed", async () => {
            // Arrange
            findByProcedureIdAndKindMock
                .mockResolvedValueOnce(null)
                .mockResolvedValueOnce(
                    buildSignedFirstRankedDecision({
                        isSuccess: false,
                        error: {},
                    } as never),
                );

            // Act
            const result = await createConcessionaireSelectionDecisionUseCase(
                buildProcedure() as never,
                ConcessionaireSelectionDecisionKind.SecondRanked,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors
                    .concessionaireSelectionDecisionNotSignedYet,
            );
            expect(createDecisionMock).not.toHaveBeenCalled();
        });

        it("returns the validation failure when the procedure id cannot identify a decision", async () => {
            // Arrange
            const procedure = {
                id: "not-a-uuid",
                ensureOpen: vi.fn(() => success()),
            };

            // Act
            const result = await createConcessionaireSelectionDecisionUseCase(
                procedure as never,
                ConcessionaireSelectionDecisionKind.FirstRanked,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(createDecisionMock).not.toHaveBeenCalled();
        });

        it("reports an already-exists failure when a concurrent create wins the unique constraint", async () => {
            // Arrange
            const uniqueViolation = new Error("unique");
            createDecisionMock.mockRejectedValue(uniqueViolation);
            isUniqueConstraintViolationMock.mockReturnValue(true);

            // Act
            const result = await createConcessionaireSelectionDecisionUseCase(
                buildProcedure() as never,
                ConcessionaireSelectionDecisionKind.FirstRanked,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors
                    .concessionaireSelectionDecisionAlreadyExists,
            );
            expect(isUniqueConstraintViolationMock).toHaveBeenCalledWith(
                uniqueViolation,
            );
        });

        it("rethrows a database error that is not a unique constraint violation", async () => {
            // Arrange
            const databaseError = new Error("connection reset");
            createDecisionMock.mockRejectedValue(databaseError);

            // Act
            const creating = createConcessionaireSelectionDecisionUseCase(
                buildProcedure() as never,
                ConcessionaireSelectionDecisionKind.FirstRanked,
            );

            // Assert
            await expect(creating).rejects.toBe(databaseError);
        });
    });
});
