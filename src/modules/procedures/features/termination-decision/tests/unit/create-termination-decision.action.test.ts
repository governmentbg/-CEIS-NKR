import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: { canManageProcedure: vi.fn() },
}));
vi.mock("../../../procedure", () => ({ getProcedure: vi.fn() }));
vi.mock(
    "../../application/create-termination-decision/create-termination-decision",
    () => ({ createTerminationDecisionUseCase: vi.fn() }),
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
import { createTerminationDecisionUseCase } from "../../application/create-termination-decision/create-termination-decision";
import { createTerminationDecisionAction } from "../../application/create-termination-decision/create-termination-decision.action";

const revalidatePathMock = vi.mocked(revalidatePath);
const getProcedureMock = vi.mocked(getProcedure);
const canManageProcedureMock = vi.mocked(
    procedureAuthorizationService.canManageProcedure,
);
const createUseCaseMock = vi.mocked(createTerminationDecisionUseCase);

const procedureId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6b";
const concedentOrganizationId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6c";
const terminationDecisionId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6d";
const procedure = { id: procedureId, concedentOrganizationId } as never;

beforeEach(() => {
    vi.clearAllMocks();
});

describe("createTerminationDecisionAction", () => {
    describe("success", () => {
        it("creates the termination decision of an authorized procedure and revalidates its page", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(procedure);
            createUseCaseMock.mockResolvedValue(
                success({ terminationDecisionId }) as never,
            );

            // Act
            const result = await createTerminationDecisionAction({
                procedureId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({ terminationDecisionId });
            expect(canManageProcedureMock).toHaveBeenCalledWith(procedure);
            expect(createUseCaseMock).toHaveBeenCalledWith(procedure);
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/procedures/${procedureId}`,
                "layout",
            );
        });
    });

    describe("failure", () => {
        it("rejects a procedure id that is not a uuid without loading the procedure", async () => {
            // Act
            const result = await createTerminationDecisionAction({
                procedureId: "not-a-uuid",
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedureId"]],
            });
            expect(getProcedureMock).not.toHaveBeenCalled();
            expect(createUseCaseMock).not.toHaveBeenCalled();
        });

        it("responds not found when the procedure does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result = await createTerminationDecisionAction({
                procedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(canManageProcedureMock).not.toHaveBeenCalled();
            expect(createUseCaseMock).not.toHaveBeenCalled();
        });
    });
});
