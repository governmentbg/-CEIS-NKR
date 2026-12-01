import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/building-blocks/application-log", async (importOriginal) => ({
    ...(await importOriginal<
        typeof import("@/building-blocks/application-log")
    >()),
    prepareCurrentUserOperationLog: vi.fn(async () => vi.fn()),
}));
vi.mock("@/building-blocks/document", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/building-blocks/document")>()),
    documentService: { validateForAttach: vi.fn() },
}));
vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        executeInTransaction: (work: () => Promise<unknown>) => work(),
    }),
);
vi.mock("../../../procedure", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../../procedure")>()),
    getProcedure: vi.fn(),
}));
vi.mock("../../infrastructure/termination-decision-repository", () => ({
    terminationDecisionRepository: { updateIfUnchanged: vi.fn() },
}));

import { str } from "@/building-blocks/application/localization";
import { documentService } from "@/building-blocks/document";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { getProcedure } from "../../../procedure";
import { signTerminationDecisionUseCase } from "../../application/sign-termination-decision/sign-termination-decision";
import { TerminationDecision } from "../../domain/termination-decision";
import { TerminationDecisionStatus } from "../../domain/termination-decision-status";
import { terminationDecisionRepository } from "../../infrastructure/termination-decision-repository";

const getProcedureMock = vi.mocked(getProcedure);
const validateForAttachMock = vi.mocked(documentService.validateForAttach);
const updateIfUnchangedMock = vi.mocked(
    terminationDecisionRepository.updateIfUnchanged,
);

const terminationDecisionId = "019ee082-2000-7000-a92b-02af505a2bb6";
const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const signedDocumentId = "019ee082-3000-7000-a92b-03af505a2bb6";
const input = {
    terminationDecisionId,
    signedDocumentId,
    decisionNumber: "TD-7/2026",
    decisionDate: new Date("2026-10-14T00:00:00.000Z"),
};

function readyForSignDecision(): TerminationDecision {
    return new TerminationDecision({
        id: terminationDecisionId,
        procedureId,
        isForProcedureAboveEuropeanThreshold: false,
        isForOpenProcedure: true,
        status: TerminationDecisionStatus.ReadyForSign,
    } as never);
}

beforeEach(() => {
    vi.clearAllMocks();
    validateForAttachMock.mockResolvedValue(
        success({ contentType: "application/pdf", size: 1024 }) as never,
    );
    getProcedureMock.mockResolvedValue({
        id: procedureId,
        concedentOrganizationId: "019ee082-1de6-7000-a92b-01af505a2bb1",
        ensureTerminable: () => success(),
    } as never);
    updateIfUnchangedMock.mockResolvedValue(readyForSignDecision());
});

describe("signTerminationDecisionUseCase", () => {
    describe("failure", () => {
        it("responds not found when the procedure of the termination decision does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result = await signTerminationDecisionUseCase(
                readyForSignDecision(),
                input,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
        });

        it("returns the failure when the procedure can no longer be terminated", async () => {
            // Arrange
            const notTerminable = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.notFound,
            });
            getProcedureMock.mockResolvedValue({
                id: procedureId,
                ensureTerminable: () => notTerminable,
            } as never);

            // Act
            const result = await signTerminationDecisionUseCase(
                readyForSignDecision(),
                input,
            );

            // Assert
            expect(result).toBe(notTerminable);
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
        });

        it("refuses the signature when the decision was changed since it was loaded", async () => {
            // Arrange
            updateIfUnchangedMock.mockResolvedValue(null);

            // Act
            const result = await signTerminationDecisionUseCase(
                readyForSignDecision(),
                input,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.terminationDecisionCannotBeSigned,
            );
        });
    });
});
