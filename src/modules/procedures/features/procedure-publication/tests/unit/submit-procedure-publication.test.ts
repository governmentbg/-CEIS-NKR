import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind, success } from "@/building-blocks/domain/result";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import type { Procedure } from "../../../procedure";

const {
    findByIdMock,
    updateMock,
    submitDraftMock,
    awaitsConfirmationMock,
    procedureBindingResolverMock,
} = vi.hoisted(() => ({
    findByIdMock: vi.fn(),
    updateMock: vi.fn(),
    submitDraftMock: vi.fn(),
    awaitsConfirmationMock: vi.fn(),
    procedureBindingResolverMock: vi.fn(),
}));

vi.mock("../../infrastructure/procedure-publication-repository", () => ({
    procedurePublicationRepository: {
        findById: findByIdMock,
        update: updateMock,
    },
}));
vi.mock(
    "@/building-blocks/publication-forms-shared",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/publication-forms-shared")
        >()),
        publicationFormService: {
            submitDraft: submitDraftMock,
            awaitsPublicationConfirmation: awaitsConfirmationMock,
        },
    }),
);
vi.mock("../../application/procedure-binding-resolver", () => ({
    createProcedureBindingResolver: procedureBindingResolverMock,
}));

const { submitProcedurePublication } = await import(
    "../../application/submit-procedure-publication/submit-procedure-publication"
);

const procedurePublicationId = createUuid();
const publicationFormId = createUuid();
const bindingResolver = { resolve: async () => ({}) };
const procedure = { id: createUuid() } as unknown as Procedure;
const command = {
    procedurePublicationId,
    procedure,
    noticeAuthorEmail: "author@example.com",
};

beforeEach(() => {
    vi.clearAllMocks();
    findByIdMock.mockResolvedValue({
        id: procedurePublicationId,
        publicationFormId,
        formKey: "ted:cn-19",
        isCorrigendum: false,
        syncStatus: vi.fn(),
    });
    procedureBindingResolverMock.mockReturnValue(bindingResolver);
    submitDraftMock.mockResolvedValue(
        success({ outcome: "submitted", submissionId: createUuid() }),
    );
    awaitsConfirmationMock.mockReturnValue(true);
});

describe("submitProcedurePublication", () => {
    describe("failure", () => {
        it("reports a publication that no longer exists without submitting", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(null);

            // Act
            const result = await submitProcedurePublication(command);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(submitDraftMock).not.toHaveBeenCalled();
        });
    });

    describe("success", () => {
        it("submits the draft and reports whether the gazette confirmation is awaited", async () => {
            // Arrange
            const submissionId = createUuid();
            submitDraftMock.mockResolvedValue(
                success({ outcome: "submitted", submissionId }),
            );

            // Act
            const result = await submitProcedurePublication(command);

            // Assert
            expectSuccessResult(result);
            expect(procedureBindingResolverMock).toHaveBeenCalledWith(
                procedure,
            );
            expect(submitDraftMock).toHaveBeenCalledWith(
                publicationFormId,
                command.noticeAuthorEmail,
                bindingResolver,
                { onSubmitted: expect.any(Function) },
            );
            expect(awaitsConfirmationMock).toHaveBeenCalledWith("ted:cn-19", {
                isCorrigendum: false,
            });
            expect(result.value).toEqual({
                outcome: "submitted",
                submissionId,
                awaitsGazetteConfirmation: true,
            });
        });

        it("mirrors the submitting status onto the publication once the form is handed over", async () => {
            // Arrange
            const syncStatusMock = vi.fn();
            const publication = {
                id: procedurePublicationId,
                publicationFormId,
                formKey: "ted:cn-19",
                isCorrigendum: false,
                syncStatus: syncStatusMock,
            };
            findByIdMock.mockResolvedValue(publication);
            await submitProcedurePublication(command);
            const { onSubmitted } = submitDraftMock.mock.calls[0][3];

            // Act
            await onSubmitted();

            // Assert
            expect(syncStatusMock).toHaveBeenCalledWith(
                PublicationFormStatus.Submitting,
            );
            expect(updateMock).toHaveBeenCalledWith(publication);
        });

        it("reports the validation report when the draft fails validation", async () => {
            // Arrange
            const report = { isValid: false, issues: [] };
            submitDraftMock.mockResolvedValue(
                success({ outcome: "validationFailed", report }),
            );

            // Act
            const result = await submitProcedurePublication(command);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                outcome: "validationFailed",
                validationReport: report,
            });
            expect(awaitsConfirmationMock).not.toHaveBeenCalled();
        });
    });
});
