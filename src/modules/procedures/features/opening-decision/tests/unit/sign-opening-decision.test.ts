import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import type { OpeningDecision } from "../../domain/opening-decision";
import { signedDecisionMaxSizeBytes } from "../../domain/signed-decision-document";

const {
    getProcedureMock,
    validateForAttachMock,
    signMock,
    updateIfUnchangedMock,
    writeLogMock,
} = vi.hoisted(() => ({
    getProcedureMock: vi.fn(),
    validateForAttachMock: vi.fn(),
    signMock: vi.fn(),
    updateIfUnchangedMock: vi.fn(),
    writeLogMock: vi.fn(),
}));

vi.mock("@/building-blocks/document", () => ({
    documentService: { validateForAttach: validateForAttachMock },
}));
vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        executeInTransaction: <T>(work: () => Promise<T>) => work(),
    }),
);
vi.mock("@/building-blocks/application-log", async (importOriginal) => ({
    ...(await importOriginal<
        typeof import("@/building-blocks/application-log")
    >()),
    prepareCurrentUserOperationLog: vi.fn(async () => writeLogMock),
}));
vi.mock("../../../procedure", () => ({ getProcedure: getProcedureMock }));
vi.mock("../../infrastructure/opening-decision-repository", () => ({
    openingDecisionRepository: { updateIfUnchanged: updateIfUnchangedMock },
}));

const { signOpeningDecisionUseCase } = await import(
    "../../application/sign-opening-decision/sign-opening-decision"
);

const procedureId = createUuid();
const openingDecisionId = createUuid();
const signedDocumentId = createUuid();
const concedentOrganizationId = createUuid();
const decisionInput = {
    openingDecisionId,
    signedDocumentId,
    decisionNumber: "РД-12",
    decisionDate: new Date("2026-10-01T00:00:00.000Z"),
};

function buildOpeningDecision(): OpeningDecision {
    return {
        id: openingDecisionId,
        procedureId,
        sign: signMock,
    } as unknown as OpeningDecision;
}

function attachedDocument(
    overrides: { contentType?: string; size?: number } = {},
) {
    return success({
        id: signedDocumentId,
        contentType: overrides.contentType ?? "application/pdf",
        size: overrides.size ?? 1024,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    getProcedureMock.mockResolvedValue({
        id: procedureId,
        concedentOrganizationId,
    });
    validateForAttachMock.mockResolvedValue(attachedDocument());
    signMock.mockReturnValue(success());
    updateIfUnchangedMock.mockResolvedValue(true);
});

describe("signOpeningDecisionUseCase", () => {
    describe("failure", () => {
        it("reports a procedure that no longer exists", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result = await signOpeningDecisionUseCase(
                buildOpeningDecision(),
                decisionInput,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(signMock).not.toHaveBeenCalled();
        });

        it("returns the attachment failure when the signed document cannot be attached", async () => {
            // Arrange
            const attachFailure = failure({
                kind: failureKind.notFound,
                messageKeyword: str.procedures.errors.notFound,
            });
            validateForAttachMock.mockResolvedValue(attachFailure);

            // Act
            const result = await signOpeningDecisionUseCase(
                buildOpeningDecision(),
                decisionInput,
            );

            // Assert
            expect(result).toBe(attachFailure);
            expect(signMock).not.toHaveBeenCalled();
        });

        it("rejects a signed document of a disallowed content type", async () => {
            // Arrange
            validateForAttachMock.mockResolvedValue(
                attachedDocument({ contentType: "image/png" }),
            );

            // Act
            const result = await signOpeningDecisionUseCase(
                buildOpeningDecision(),
                decisionInput,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.signedDecisionFileInvalidType,
            );
            expect(signMock).not.toHaveBeenCalled();
        });

        it("rejects a signed document larger than the maximum size", async () => {
            // Arrange
            validateForAttachMock.mockResolvedValue(
                attachedDocument({ size: signedDecisionMaxSizeBytes + 1 }),
            );

            // Act
            const result = await signOpeningDecisionUseCase(
                buildOpeningDecision(),
                decisionInput,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.signedDecisionFileTooLarge,
            );
            expect(signMock).not.toHaveBeenCalled();
        });

        it("returns the domain failure when the decision cannot be signed", async () => {
            // Arrange
            const signFailure = failure({
                kind: failureKind.state,
                messageKeyword:
                    str.procedures.errors.openingDecisionCannotBeSigned,
            });
            signMock.mockReturnValue(signFailure);

            // Act
            const result = await signOpeningDecisionUseCase(
                buildOpeningDecision(),
                decisionInput,
            );

            // Assert
            expect(result).toBe(signFailure);
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
        });

        it("reports the decision as not signable when a concurrent write wins", async () => {
            // Arrange
            updateIfUnchangedMock.mockResolvedValue(false);

            // Act
            const result = await signOpeningDecisionUseCase(
                buildOpeningDecision(),
                decisionInput,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.openingDecisionCannotBeSigned,
            );
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });

    describe("success", () => {
        it("signs the decision, persists it and returns the procedure's location", async () => {
            // Arrange
            const openingDecision = buildOpeningDecision();

            // Act
            const result = await signOpeningDecisionUseCase(
                openingDecision,
                decisionInput,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                concedentOrganizationId,
                procedureId,
            });
            expect(signMock).toHaveBeenCalledWith({
                signedDocumentId: decisionInput.signedDocumentId,
                decisionNumber: decisionInput.decisionNumber,
                decisionDate: decisionInput.decisionDate,
            });
            expect(updateIfUnchangedMock).toHaveBeenCalledWith(openingDecision);
            expect(writeLogMock).toHaveBeenCalledWith({
                procedureId,
                decisionId: openingDecisionId,
            });
        });
    });
});
