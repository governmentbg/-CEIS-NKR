import { beforeEach, describe, expect, it, vi } from "vitest";

import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const { findByProcedureIdMock, findPublicationFormMock } = vi.hoisted(() => ({
    findByProcedureIdMock: vi.fn(),
    findPublicationFormMock: vi.fn(),
}));

vi.mock("../../infrastructure/procedure-publication-repository", () => ({
    procedurePublicationRepository: {
        findByProcedureId: findByProcedureIdMock,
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

const { getProcedurePublicationSubmitState } = await import(
    "../../application/get-procedure-publication-submit-state/get-procedure-publication-submit-state"
);

const procedureId = createUuid();
const procedurePublicationId = createUuid();
const publicationFormId = createUuid();

beforeEach(() => {
    vi.clearAllMocks();
    findByProcedureIdMock.mockResolvedValue({
        id: procedurePublicationId,
        publicationFormId,
        status: "draft",
    });
    findPublicationFormMock.mockResolvedValue({
        status: PublicationFormStatus.ReadyToSubmit,
    });
});

describe("getProcedurePublicationSubmitState", () => {
    describe("failure", () => {
        it("reports a procedure without a publication", async () => {
            // Arrange
            findByProcedureIdMock.mockResolvedValue(null);

            // Act
            const result =
                await getProcedurePublicationSubmitState(procedureId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.notFound,
            );
            expect(findPublicationFormMock).not.toHaveBeenCalled();
        });

        it("reports a publication whose form no longer exists", async () => {
            // Arrange
            findPublicationFormMock.mockResolvedValue(null);

            // Act
            const result =
                await getProcedurePublicationSubmitState(procedureId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(findPublicationFormMock).toHaveBeenCalledWith(
                publicationFormId,
            );
        });
    });

    describe("success", () => {
        it("reports the publication ready to submit once its form is ready to submit", async () => {
            // Act
            const result =
                await getProcedurePublicationSubmitState(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.procedurePublicationId).toBe(
                procedurePublicationId,
            );
            expect(result.value.readyToSubmit.isSuccess).toBe(true);
        });

        it("reports the publication not ready to submit while its form is still being drafted", async () => {
            // Arrange
            findPublicationFormMock.mockResolvedValue({
                status: PublicationFormStatus.Draft,
            });

            // Act
            const result =
                await getProcedurePublicationSubmitState(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.readyToSubmit.isSuccess).toBe(false);
        });
    });
});
