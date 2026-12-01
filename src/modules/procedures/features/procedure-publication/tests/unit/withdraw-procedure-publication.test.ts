import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import type { Procedure } from "../../../procedure";

const {
    findByIdForUpdateMock,
    ensureAwaitingMock,
    withdrawPublicationMock,
    returnProcedureToDraftMock,
} = vi.hoisted(() => ({
    findByIdForUpdateMock: vi.fn(),
    ensureAwaitingMock: vi.fn(),
    withdrawPublicationMock: vi.fn(),
    returnProcedureToDraftMock: vi.fn(),
}));

vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        executeInTransactionForResult: <T>(work: () => Promise<T>) => work(),
    }),
);
vi.mock("../../infrastructure/procedure-publication-repository", () => ({
    procedurePublicationRepository: {
        findByIdForUpdate: findByIdForUpdateMock,
    },
}));
vi.mock("../../application/ensure-awaiting-publication-confirmation", () => ({
    ensureAwaitingPublicationConfirmation: ensureAwaitingMock,
}));
vi.mock(
    "@/building-blocks/publication-forms-shared",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/publication-forms-shared")
        >()),
        publicationFormService: {
            withdrawPublication: withdrawPublicationMock,
        },
    }),
);
vi.mock("../../../procedure", () => ({
    returnProcedureToDraft: returnProcedureToDraftMock,
}));

const { withdrawProcedurePublication } = await import(
    "../../application/withdraw-procedure-publication/withdraw-procedure-publication"
);

const procedurePublicationId = createUuid();
const procedureId = createUuid();
const publicationFormId = createUuid();
const procedure = { status: "awaiting_publication" } as unknown as Procedure;

beforeEach(() => {
    vi.clearAllMocks();
    findByIdForUpdateMock.mockResolvedValue({ procedureId, publicationFormId });
    ensureAwaitingMock.mockReturnValue(success());
    withdrawPublicationMock.mockResolvedValue(success());
    returnProcedureToDraftMock.mockResolvedValue(success());
});

describe("withdrawProcedurePublication", () => {
    describe("failure", () => {
        it("reports a publication that no longer exists", async () => {
            // Arrange
            findByIdForUpdateMock.mockResolvedValue(null);

            // Act
            const result = await withdrawProcedurePublication({
                procedurePublicationId,
                procedure,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(withdrawPublicationMock).not.toHaveBeenCalled();
        });

        it("returns the withdrawal failure without returning the procedure to draft", async () => {
            // Arrange
            const withdrawFailure = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.notFound,
            });
            withdrawPublicationMock.mockResolvedValue(withdrawFailure);

            // Act
            const result = await withdrawProcedurePublication({
                procedurePublicationId,
                procedure,
            });

            // Assert
            expect(result).toBe(withdrawFailure);
            expect(returnProcedureToDraftMock).not.toHaveBeenCalled();
        });

        it("returns the procedure failure when the procedure cannot return to draft", async () => {
            // Arrange
            const returnFailure = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.notFound,
            });
            returnProcedureToDraftMock.mockResolvedValue(returnFailure);

            // Act
            const result = await withdrawProcedurePublication({
                procedurePublicationId,
                procedure,
            });

            // Assert
            expect(result).toBe(returnFailure);
        });
    });

    describe("success", () => {
        it("withdraws the form and returns the procedure to draft", async () => {
            // Act
            const result = await withdrawProcedurePublication({
                procedurePublicationId,
                procedure,
            });

            // Assert
            expectSuccessResult(result);
            expect(ensureAwaitingMock).toHaveBeenCalledWith(
                expect.objectContaining({ procedureId }),
                procedure.status,
            );
            expect(withdrawPublicationMock).toHaveBeenCalledWith(
                publicationFormId,
            );
            expect(returnProcedureToDraftMock).toHaveBeenCalledWith(
                procedureId,
            );
        });
    });
});
