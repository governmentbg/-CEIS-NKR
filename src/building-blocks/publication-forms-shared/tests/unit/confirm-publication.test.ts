import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    dispatchManyMock,
    findFormByIdMock,
    findSubmittedByFormIdMock,
    updateFormMock,
    updateSubmissionMock,
} = vi.hoisted(() => ({
    dispatchManyMock: vi.fn(),
    findFormByIdMock: vi.fn(),
    findSubmittedByFormIdMock: vi.fn(),
    updateFormMock: vi.fn(),
    updateSubmissionMock: vi.fn(),
}));

vi.mock("../../infrastructure/publication-form-repository", () => ({
    publicationFormRepository: {
        findById: findFormByIdMock,
        update: updateFormMock,
    },
}));

vi.mock("../../infrastructure/publication-form-submission-repository", () => ({
    publicationFormSubmissionRepository: {
        findSubmittedByFormId: findSubmittedByFormIdMock,
        update: updateSubmissionMock,
    },
}));

vi.mock("../../../infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));

vi.mock("../../../infrastructure/domain-events", () => ({
    queuedDomainEventDispatcher: { dispatchMany: dispatchManyMock },
}));

import { expectFailureResult } from "@/tests/default-assertions";
import { keywords } from "../../../domain/domain-keywords";
import { failureKind } from "../../../domain/result";
import {
    confirmPublication,
    withdrawPublication,
} from "../../application/publication/confirm-publication";
import { PublicationForm } from "../../domain/publication-form";
import { PublicationFormKind } from "../../domain/publication-form-kind";
import { PublicationFormStatus } from "../../domain/publication-form-status";
import { PublicationFormSubmission } from "../../domain/publication-form-submission";
import { PublicationFormSubmissionStatus } from "../../domain/publication-form-submission-status";

const formKey = "bg:bgp001";
const providerVersion = "v1";
const publicationFormId = "01970000-0000-7000-8000-000000000011";
const submissionId = "01970000-0000-7000-8000-000000000012";

function formWithStatus(status: PublicationFormStatus): PublicationForm {
    return new PublicationForm({
        id: publicationFormId,
        formKey,
        kind: PublicationFormKind.BgNational,
        providerVersion,
        status,
        answers: {
            formKey,
            providerVersion,
            values: {},
            repeatableInstances: {},
        },
        exportedDocumentId: null,
        correctedNoticeVersionIdentifier: null,
        isMigrated: false,
    });
}

function submissionWithStatus(
    status: PublicationFormSubmissionStatus,
): PublicationFormSubmission {
    return new PublicationFormSubmission({
        id: submissionId,
        publicationFormId,
        attempt: 1,
        status,
        providerVersion,
        noticeAuthorEmail: "author@example.bg",
        submittedAnswers: {
            formKey,
            providerVersion,
            values: {},
            repeatableInstances: {},
        },
        validationReport: null,
        serializedOutput: null,
        externalId: null,
        providerResponse: null,
        externalPublicationNumber: null,
        publishedAt: null,
    });
}

function expectNothingWritten(): void {
    expect(updateSubmissionMock).not.toHaveBeenCalled();
    expect(updateFormMock).not.toHaveBeenCalled();
    expect(dispatchManyMock).not.toHaveBeenCalled();
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("confirmPublication", () => {
    describe("failure", () => {
        it("rejects an attempt that refuses the published transition", async () => {
            // Arrange
            const submission = submissionWithStatus(
                PublicationFormSubmissionStatus.Withdrawn,
            );
            findFormByIdMock.mockResolvedValue(
                formWithStatus(PublicationFormStatus.Submitted),
            );
            findSubmittedByFormIdMock.mockResolvedValue(submission);

            // Act
            const result = await confirmPublication(publicationFormId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.invalidStatusTransition,
            );
            expect(submission.status).toBe(
                PublicationFormSubmissionStatus.Withdrawn,
            );
            expectNothingWritten();
        });

        it("rejects a form that no longer awaits publication", async () => {
            // Arrange
            const form = formWithStatus(PublicationFormStatus.ReadyToSubmit);
            findFormByIdMock.mockResolvedValue(form);
            findSubmittedByFormIdMock.mockResolvedValue(
                submissionWithStatus(PublicationFormSubmissionStatus.Submitted),
            );

            // Act
            const result = await confirmPublication(publicationFormId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.invalidStatusTransition,
            );
            expect(form.status).toBe(PublicationFormStatus.ReadyToSubmit);
            expectNothingWritten();
        });
    });
});

describe("withdrawPublication", () => {
    describe("failure", () => {
        it("rejects a form that has no attempt awaiting publication", async () => {
            // Arrange
            findFormByIdMock.mockResolvedValue(
                formWithStatus(PublicationFormStatus.Submitted),
            );
            findSubmittedByFormIdMock.mockResolvedValue(null);

            // Act
            const result = await withdrawPublication(publicationFormId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error).toMatchObject({
                messageKeyword: keywords.publicationForms.errors.notFound,
                resource: "publicationForm",
            });
            expect(findFormByIdMock).toHaveBeenCalledWith(publicationFormId);
            expect(findSubmittedByFormIdMock).toHaveBeenCalledWith(
                publicationFormId,
            );
            expectNothingWritten();
        });

        it("rejects an attempt that refuses the withdrawn transition", async () => {
            // Arrange
            const submission = submissionWithStatus(
                PublicationFormSubmissionStatus.Published,
            );
            findFormByIdMock.mockResolvedValue(
                formWithStatus(PublicationFormStatus.Submitted),
            );
            findSubmittedByFormIdMock.mockResolvedValue(submission);

            // Act
            const result = await withdrawPublication(publicationFormId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.invalidStatusTransition,
            );
            expect(submission.status).toBe(
                PublicationFormSubmissionStatus.Published,
            );
            expectNothingWritten();
        });

        it("rejects a form that no longer awaits publication", async () => {
            // Arrange
            const form = formWithStatus(PublicationFormStatus.Published);
            findFormByIdMock.mockResolvedValue(form);
            findSubmittedByFormIdMock.mockResolvedValue(
                submissionWithStatus(PublicationFormSubmissionStatus.Submitted),
            );

            // Act
            const result = await withdrawPublication(publicationFormId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.invalidStatusTransition,
            );
            expect(form.status).toBe(PublicationFormStatus.Published);
            expectNothingWritten();
        });
    });
});
