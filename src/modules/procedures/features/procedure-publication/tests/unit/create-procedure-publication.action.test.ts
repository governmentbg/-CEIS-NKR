import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { TedPublicationFormKey } from "@/building-blocks/publication-forms-shared";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import type { Procedure } from "../../../procedure";

const {
    revalidatePathMock,
    canManageProcedureMock,
    getProcedureMock,
    createProcedurePublicationMock,
} = vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    canManageProcedureMock: vi.fn(),
    getProcedureMock: vi.fn(),
    createProcedurePublicationMock: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));

vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageProcedure: canManageProcedureMock,
    },
}));

vi.mock("../../../procedure", () => ({ getProcedure: getProcedureMock }));

vi.mock(
    "../../application/create-procedure-publication/create-procedure-publication",
    () => ({ createProcedurePublication: createProcedurePublicationMock }),
);

const { createProcedurePublicationAction } = await import(
    "../../application/create-procedure-publication/create-procedure-publication.action"
);

beforeEach(() => {
    vi.clearAllMocks();
});

describe("createProcedurePublicationAction", () => {
    describe("success", () => {
        it("passes the form the officer chose to the use case and revalidates the procedure layout", async () => {
            // Arrange
            const procedure = {
                id: createUuid(),
                concedentOrganizationId: createUuid(),
            } as Procedure;
            const formKey = TedPublicationFormKey.PriorInformationNotice;
            getProcedureMock.mockResolvedValue(procedure);
            createProcedurePublicationMock.mockResolvedValue(
                success({ procedurePublicationId: createUuid() }),
            );

            // Act
            const result = await createProcedurePublicationAction({
                procedureId: procedure.id,
                formKey,
            });

            // Assert
            expectSuccessResult(result);
            expect(createProcedurePublicationMock).toHaveBeenCalledWith({
                procedure,
                formKey,
            });
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${procedure.concedentOrganizationId}/procedures/${procedure.id}`,
                "layout",
            );
        });
    });

    describe("failure", () => {
        it("rejects a form key outside the procedure's own notices before loading the procedure", async () => {
            // Arrange
            const awardNoticeFormKey =
                TedPublicationFormKey.ConcessionAwardNotice;

            // Act
            const result = await createProcedurePublicationAction({
                procedureId: createUuid(),
                formKey:
                    awardNoticeFormKey as typeof TedPublicationFormKey.ConcessionNotice,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["formKey"]],
            });
            expect(getProcedureMock).not.toHaveBeenCalled();
            expect(createProcedurePublicationMock).not.toHaveBeenCalled();
        });

        it("rejects a malformed procedure id before loading the procedure", async () => {
            // Arrange
            const procedureId = "not-a-uuid";

            // Act
            const result = await createProcedurePublicationAction({
                procedureId,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedureId"]],
            });
            expect(getProcedureMock).not.toHaveBeenCalled();
            expect(createProcedurePublicationMock).not.toHaveBeenCalled();
        });

        it("reports a procedure that does not exist", async () => {
            // Arrange
            const procedureId = createUuid();
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result = await createProcedurePublicationAction({
                procedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(canManageProcedureMock).not.toHaveBeenCalled();
            expect(createProcedurePublicationMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating the procedure", async () => {
            // Arrange
            const procedure = {
                id: createUuid(),
                concedentOrganizationId: createUuid(),
            } as Procedure;
            const useCaseFailure = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.amendmentCannotGoLive,
            });
            getProcedureMock.mockResolvedValue(procedure);
            createProcedurePublicationMock.mockResolvedValue(useCaseFailure);

            // Act
            const result = await createProcedurePublicationAction({
                procedureId: procedure.id,
            });

            // Assert
            expect(result).toBe(useCaseFailure);
            expect(canManageProcedureMock).toHaveBeenCalledWith(procedure);
            expect(createProcedurePublicationMock).toHaveBeenCalledWith({
                procedure,
            });
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
