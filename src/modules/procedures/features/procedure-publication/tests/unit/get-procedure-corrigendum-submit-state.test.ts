import { beforeEach, describe, expect, it, vi } from "vitest";

import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const { findCorrigendumMock, findPublicationFormMock } = vi.hoisted(() => ({
    findCorrigendumMock: vi.fn(),
    findPublicationFormMock: vi.fn(),
}));

vi.mock("../../infrastructure/procedure-publication-repository", () => ({
    procedurePublicationRepository: {
        findCorrigendumByProcedureId: findCorrigendumMock,
    },
}));
vi.mock(
    "@/building-blocks/publication-forms-shared/infrastructure/publication-form-read-only-repository",
    () => ({
        publicationFormReadOnlyRepository: {
            findById: findPublicationFormMock,
        },
    }),
);

const { getProcedureCorrigendumSubmitState } = await import(
    "../../application/get-procedure-corrigendum-submit-state/get-procedure-corrigendum-submit-state"
);

const procedureId = createUuid();
const corrigendumId = createUuid();
const publicationFormId = createUuid();

function corrigendumRow() {
    return {
        id: corrigendumId,
        publicationFormId,
        status: "draft",
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    findCorrigendumMock.mockResolvedValue(corrigendumRow());
    findPublicationFormMock.mockResolvedValue({
        status: PublicationFormStatus.ReadyToSubmit,
    });
});

describe("getProcedureCorrigendumSubmitState", () => {
    describe("failure", () => {
        it("reports a procedure without a corrigendum", async () => {
            // Arrange
            findCorrigendumMock.mockResolvedValue(null);

            // Act
            const result =
                await getProcedureCorrigendumSubmitState(procedureId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.notFound,
            );
            expect(findPublicationFormMock).not.toHaveBeenCalled();
        });

        it("reports a corrigendum whose publication form no longer exists", async () => {
            // Arrange
            findPublicationFormMock.mockResolvedValue(null);

            // Act
            const result =
                await getProcedureCorrigendumSubmitState(procedureId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(findPublicationFormMock).toHaveBeenCalledWith(
                publicationFormId,
            );
        });
    });

    describe("success", () => {
        it("reports the corrigendum ready to submit once its form is ready to submit", async () => {
            // Act
            const result =
                await getProcedureCorrigendumSubmitState(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.procedurePublicationId).toBe(corrigendumId);
            expect(result.value.status).toBe("draft");
            expect(result.value.readyToSubmit.isSuccess).toBe(true);
        });

        it("reports the corrigendum not ready to submit while its form is still being drafted", async () => {
            // Arrange
            findPublicationFormMock.mockResolvedValue({
                status: PublicationFormStatus.Draft,
            });

            // Act
            const result =
                await getProcedureCorrigendumSubmitState(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.readyToSubmit.isSuccess).toBe(false);
        });
    });
});
