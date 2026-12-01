import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: { canManageTerminationDecision: vi.fn() },
}));
vi.mock("../../../procedure", () => ({ getProcedure: vi.fn() }));
vi.mock("../../infrastructure/termination-decision-repository", () => ({
    terminationDecisionRepository: { findById: vi.fn() },
}));
vi.mock(
    "../../application/delete-termination-decision/delete-termination-decision",
    () => ({ deleteTerminationDecisionUseCase: vi.fn() }),
);

import { revalidatePath } from "next/cache";
import { str } from "@/building-blocks/application/localization";
import { failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { getProcedure } from "../../../procedure";
import { deleteTerminationDecisionUseCase } from "../../application/delete-termination-decision/delete-termination-decision";
import { deleteTerminationDecisionAction } from "../../application/delete-termination-decision/delete-termination-decision.action";
import { terminationDecisionRepository } from "../../infrastructure/termination-decision-repository";

const revalidatePathMock = vi.mocked(revalidatePath);
const getProcedureMock = vi.mocked(getProcedure);
const findDecisionMock = vi.mocked(terminationDecisionRepository.findById);
const canManageDecisionMock = vi.mocked(
    procedureAuthorizationService.canManageTerminationDecision,
);
const deleteUseCaseMock = vi.mocked(deleteTerminationDecisionUseCase);

const procedureId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6b";
const concedentOrganizationId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6c";
const terminationDecisionId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6d";
const terminationDecision = { id: terminationDecisionId, procedureId } as never;
const procedure = { id: procedureId, concedentOrganizationId } as never;

beforeEach(() => {
    vi.clearAllMocks();
    findDecisionMock.mockResolvedValue(terminationDecision);
    getProcedureMock.mockResolvedValue(procedure);
});

describe("deleteTerminationDecisionAction", () => {
    describe("success", () => {
        it("deletes an authorized termination decision and revalidates its procedure page", async () => {
            // Arrange
            deleteUseCaseMock.mockResolvedValue(success());

            // Act
            const result = await deleteTerminationDecisionAction({
                terminationDecisionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                procedureId,
                concedentOrganizationId,
            });
            expect(canManageDecisionMock).toHaveBeenCalledWith(
                terminationDecision,
            );
            expect(deleteUseCaseMock).toHaveBeenCalledWith(terminationDecision);
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/procedures/${procedureId}`,
                "layout",
            );
        });
    });

    describe("failure", () => {
        it("rejects a termination decision id that is not a uuid without loading anything", async () => {
            // Act
            const result = await deleteTerminationDecisionAction({
                terminationDecisionId: "not-a-uuid",
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["terminationDecisionId"]],
            });
            expect(findDecisionMock).not.toHaveBeenCalled();
        });

        it("responds not found when the termination decision does not exist", async () => {
            // Arrange
            findDecisionMock.mockResolvedValue(null);

            // Act
            const result = await deleteTerminationDecisionAction({
                terminationDecisionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.terminationDecisionNotFound,
            );
            expect(deleteUseCaseMock).not.toHaveBeenCalled();
        });

        it("responds not found when the procedure of the termination decision does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result = await deleteTerminationDecisionAction({
                terminationDecisionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(deleteUseCaseMock).not.toHaveBeenCalled();
        });
    });
});
