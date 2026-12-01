import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    PublicationFormStatus,
    PublicationFormSubmittedEvent,
} from "@/building-blocks/publication-forms-shared";
import { ConcessionPublicationStatus } from "../../domain/concession-publication-status";
import {
    buildConcession,
    buildConcessionPublication,
} from "./concession-publication-fixtures";

const {
    findByPublicationFormIdMock,
    updateMock,
    lockAllByConcessionIdMock,
    loadPublicationSetSiblingsMock,
    getConcessionMock,
    processSubmissionMock,
    hasExternalPublisherMock,
    loggerErrorMock,
} = vi.hoisted(() => ({
    findByPublicationFormIdMock: vi.fn(),
    updateMock: vi.fn(),
    lockAllByConcessionIdMock: vi.fn(),
    loadPublicationSetSiblingsMock: vi.fn(),
    getConcessionMock: vi.fn(),
    processSubmissionMock: vi.fn(),
    hasExternalPublisherMock: vi.fn(),
    loggerErrorMock: vi.fn(),
}));

vi.mock("../../infrastructure/concession-publication-repository", () => ({
    concessionPublicationRepository: {
        findByPublicationFormId: findByPublicationFormIdMock,
        update: updateMock,
        lockAllByConcessionId: lockAllByConcessionIdMock,
    },
}));

vi.mock("@/building-blocks/infrastructure/logging", () => ({
    logger: { error: loggerErrorMock },
}));

vi.mock("@/building-blocks/publication-forms-shared", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/publication-forms-shared")
    >()),
    publicationFormService: {
        processSubmission: processSubmissionMock,
        hasExternalPublisher: hasExternalPublisherMock,
    },
}));

vi.mock("@/modules/concessions/features/concession", () => ({
    getConcession: getConcessionMock,
}));

vi.mock("../../application/concession-publication-set", async (original) => ({
    ...(await original<
        typeof import("../../application/concession-publication-set")
    >()),
    loadPublicationSetSiblings: loadPublicationSetSiblingsMock,
}));

const { PublicationFormSubmittedSubmitToTed } = await import(
    "../../application/domain-event-handlers/publication-form-submitted-submit-to-ted"
);

const publicationFormId = createUuid();
const submissionId = createUuid();
const submittedEvent = PublicationFormSubmittedEvent.create({
    publicationFormId,
    submissionId,
});
const concession = buildConcession({
    isAboveEuropeanThreshold: false,
});

beforeEach(() => {
    vi.clearAllMocks();
    getConcessionMock.mockResolvedValue(concession);
    loadPublicationSetSiblingsMock.mockResolvedValue([]);
    hasExternalPublisherMock.mockReturnValue(false);
    updateMock.mockResolvedValue(undefined);
});

describe("PublicationFormSubmittedSubmitToTed", () => {
    describe("success", () => {
        it("submits the form and mirrors its submitted status onto the concession publication", async () => {
            // Arrange
            const concessionPublication = buildConcessionPublication({
                publicationFormId,
                concessionId: concession.id,
            });
            findByPublicationFormIdMock.mockResolvedValue(
                concessionPublication,
            );
            processSubmissionMock.mockResolvedValue(
                success({
                    outcome: "submitted",
                    formStatus: PublicationFormStatus.Submitted,
                }),
            );

            // Act
            await PublicationFormSubmittedSubmitToTed.handle(submittedEvent);

            // Assert
            expect(lockAllByConcessionIdMock).toHaveBeenCalledWith(
                concession.id,
            );
            expect(processSubmissionMock).toHaveBeenCalledWith(submissionId, {
                concessionLaw: concession.law,
                holdPublication: false,
            });
            expect(concessionPublication.status).toBe(
                ConcessionPublicationStatus.Submitted,
            );
            expect(updateMock).toHaveBeenCalledWith(concessionPublication);
            expect(loggerErrorMock).not.toHaveBeenCalled();
        });

        it("leaves the concession publication untouched when the submission was skipped", async () => {
            // Arrange
            const concessionPublication = buildConcessionPublication({
                publicationFormId,
                concessionId: concession.id,
            });
            findByPublicationFormIdMock.mockResolvedValue(
                concessionPublication,
            );
            processSubmissionMock.mockResolvedValue(
                success({
                    outcome: "skipped",
                    formStatus: PublicationFormStatus.Draft,
                }),
            );

            // Act
            await PublicationFormSubmittedSubmitToTed.handle(submittedEvent);

            // Assert
            expect(concessionPublication.status).toBe(
                ConcessionPublicationStatus.Draft,
            );
            expect(updateMock).not.toHaveBeenCalled();
        });

        it("does nothing when no concession publication is linked to the form", async () => {
            // Arrange
            findByPublicationFormIdMock.mockResolvedValue(null);

            // Act
            await PublicationFormSubmittedSubmitToTed.handle(submittedEvent);

            // Assert
            expect(lockAllByConcessionIdMock).not.toHaveBeenCalled();
            expect(processSubmissionMock).not.toHaveBeenCalled();
        });

        it("logs the submission failure and leaves the concession publication untouched", async () => {
            // Arrange
            const concessionPublication = buildConcessionPublication({
                publicationFormId,
                concessionId: concession.id,
            });
            findByPublicationFormIdMock.mockResolvedValue(
                concessionPublication,
            );
            processSubmissionMock.mockResolvedValue(
                failure({
                    kind: failureKind.state,
                    messageKeyword: "publicationForm.submit.blocked",
                }),
            );

            // Act
            await PublicationFormSubmittedSubmitToTed.handle(submittedEvent);

            // Assert
            expect(loggerErrorMock).toHaveBeenCalledWith(
                new Error("publicationForm.submit.blocked"),
                "Processing a scheduled publication form submission failed.",
                { submissionId, publicationFormId },
            );
            expect(updateMock).not.toHaveBeenCalled();
        });
    });
});
