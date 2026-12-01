import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import type { PublicationFormSubmittedEvent } from "@/building-blocks/publication-forms-shared";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared";

const {
    findByPublicationFormIdMock,
    updateMock,
    processSubmissionMock,
    syncStatusMock,
    logErrorMock,
} = vi.hoisted(() => ({
    findByPublicationFormIdMock: vi.fn(),
    updateMock: vi.fn(),
    processSubmissionMock: vi.fn(),
    syncStatusMock: vi.fn(),
    logErrorMock: vi.fn(),
}));

vi.mock(
    "@/building-blocks/publication-forms-shared",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/publication-forms-shared")
        >()),
        publicationFormService: { processSubmission: processSubmissionMock },
    }),
);
vi.mock("@/building-blocks/infrastructure/logging", () => ({
    logger: { error: logErrorMock },
}));
vi.mock("../../infrastructure/procedure-publication-repository", () => ({
    procedurePublicationRepository: {
        findByPublicationFormId: findByPublicationFormIdMock,
        update: updateMock,
    },
}));

const { PublicationFormSubmittedSubmitToTed } = await import(
    "../../application/domain-event-handlers/publication-form-submitted-submit-to-ted"
);

const publicationFormId = createUuid();
const submissionId = createUuid();
const event = {
    payload: { publicationFormId, submissionId },
} as unknown as PublicationFormSubmittedEvent;

beforeEach(() => {
    vi.clearAllMocks();
    findByPublicationFormIdMock.mockResolvedValue({
        syncStatus: syncStatusMock,
    });
    processSubmissionMock.mockResolvedValue({
        isSuccess: true,
        value: {
            outcome: "submitted",
            formStatus: PublicationFormStatus.Submitted,
        },
    });
});

describe("PublicationFormSubmittedSubmitToTed", () => {
    describe("success", () => {
        it("logs a failed submission and leaves the procedure publication unchanged", async () => {
            // Arrange
            processSubmissionMock.mockResolvedValue({
                isSuccess: false,
                error: { messageKeyword: "str_core_validation_invalid" },
            });

            // Act
            await PublicationFormSubmittedSubmitToTed.handle(event);

            // Assert
            expect(logErrorMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    message: "str_core_validation_invalid",
                }),
                "Processing a scheduled publication form submission failed.",
                { submissionId, publicationFormId },
            );
            expect(syncStatusMock).not.toHaveBeenCalled();
            expect(updateMock).not.toHaveBeenCalled();
        });

        it("does nothing when the publication form has no procedure publication", async () => {
            // Arrange
            findByPublicationFormIdMock.mockResolvedValue(null);

            // Act
            await PublicationFormSubmittedSubmitToTed.handle(event);

            // Assert
            expect(processSubmissionMock).not.toHaveBeenCalled();
            expect(updateMock).not.toHaveBeenCalled();
        });

        it("leaves the procedure publication unchanged when the submission was skipped", async () => {
            // Arrange
            processSubmissionMock.mockResolvedValue({
                isSuccess: true,
                value: { outcome: "skipped" },
            });

            // Act
            await PublicationFormSubmittedSubmitToTed.handle(event);

            // Assert
            expect(syncStatusMock).not.toHaveBeenCalled();
            expect(updateMock).not.toHaveBeenCalled();
        });

        it("mirrors the submitted form status onto the procedure publication", async () => {
            // Arrange
            const procedurePublication = { syncStatus: syncStatusMock };
            findByPublicationFormIdMock.mockResolvedValue(procedurePublication);

            // Act
            await PublicationFormSubmittedSubmitToTed.handle(event);

            // Assert
            expect(processSubmissionMock).toHaveBeenCalledWith(submissionId);
            expect(syncStatusMock).toHaveBeenCalledWith(
                PublicationFormStatus.Submitted,
            );
            expect(updateMock).toHaveBeenCalledWith(procedurePublication);
            expect(logErrorMock).not.toHaveBeenCalled();
        });
    });
});
