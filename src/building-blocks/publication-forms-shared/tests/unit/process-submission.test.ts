import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    dispatchManyMock,
    findFormByIdMock,
    findSubmissionByIdMock,
    getProviderForFormKeyMock,
    loggerErrorMock,
    loggerWarnMock,
    updateFormMock,
    updateSubmissionMock,
} = vi.hoisted(() => ({
    dispatchManyMock: vi.fn(),
    findFormByIdMock: vi.fn(),
    findSubmissionByIdMock: vi.fn(),
    getProviderForFormKeyMock: vi.fn(),
    loggerErrorMock: vi.fn(),
    loggerWarnMock: vi.fn(),
    updateFormMock: vi.fn(),
    updateSubmissionMock: vi.fn(),
}));

vi.mock("../../application/providers/provider-registry", () => ({
    getProviderForFormKey: getProviderForFormKeyMock,
}));

vi.mock("../../infrastructure/publication-form-repository", () => ({
    publicationFormRepository: {
        findById: findFormByIdMock,
        update: updateFormMock,
    },
}));

vi.mock("../../infrastructure/publication-form-submission-repository", () => ({
    publicationFormSubmissionRepository: {
        findById: findSubmissionByIdMock,
        update: updateSubmissionMock,
    },
}));

vi.mock("../../../infrastructure/domain-events", () => ({
    queuedDomainEventDispatcher: { dispatchMany: dispatchManyMock },
}));

vi.mock("../../../infrastructure/logging", () => ({
    logger: { error: loggerErrorMock, warn: loggerWarnMock },
}));

import { ConcessionLaw } from "../../../domain/concession-law";
import { failureKind } from "../../../domain/result";
import type { PublicationFormProvider } from "../../application/providers/publication-form-provider";
import { processSubmission } from "../../application/submission/process-submission";
import { PublicationFormStatusChangedEvent } from "../../domain/domain-events";
import { PublicationForm } from "../../domain/publication-form";
import { PublicationFormKind } from "../../domain/publication-form-kind";
import { PublicationFormStatus } from "../../domain/publication-form-status";
import { PublicationFormSubmission } from "../../domain/publication-form-submission";
import { PublicationFormSubmissionStatus } from "../../domain/publication-form-submission-status";

const formKey = "ted:cn-19";
const providerVersion = "1.14.0";
const publicationFormId = "01970000-0000-7000-8000-000000000001";
const submissionId = "01970000-0000-7000-8000-000000000002";
const noticeAuthorEmail = "author@example.bg";
const serializedOutput = "<ContractNotice />";
const externalId = "00012345-2026";
const rawResponse = { status: "ACCEPTED" };
const concessionLaw = ConcessionLaw.Zk;

const acceptedReceipt = {
    outcome: "accepted" as const,
    externalId,
    rawResponse,
};

function formWithStatus(status: PublicationFormStatus): PublicationForm {
    return new PublicationForm({
        id: publicationFormId,
        formKey,
        kind: PublicationFormKind.EformsTed,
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

function submissionWith(
    overrides: {
        status?: PublicationFormSubmissionStatus;
        noticeAuthorEmail?: string | null;
        serializedOutput?: string | null;
    } = {},
): PublicationFormSubmission {
    return new PublicationFormSubmission({
        id: submissionId,
        publicationFormId,
        attempt: 1,
        status: overrides.status ?? PublicationFormSubmissionStatus.Submitting,
        providerVersion,
        noticeAuthorEmail:
            overrides.noticeAuthorEmail === undefined
                ? noticeAuthorEmail
                : overrides.noticeAuthorEmail,
        submittedAnswers: {
            formKey,
            providerVersion,
            values: {},
            repeatableInstances: {},
        },
        validationReport: null,
        serializedOutput:
            overrides.serializedOutput === undefined
                ? serializedOutput
                : overrides.serializedOutput,
        externalId: null,
        providerResponse: null,
        externalPublicationNumber: null,
        publishedAt: null,
    });
}

function providerWith(
    overrides: Partial<PublicationFormProvider> = {},
): PublicationFormProvider {
    return {
        kind: PublicationFormKind.EformsTed,
        formKeyPrefix: "ted:",
        listForms: vi.fn(),
        compileSchema: vi.fn(),
        validate: vi.fn(),
        submit: vi.fn().mockResolvedValue(acceptedReceipt),
        ...overrides,
    };
}

function arrangeProvider(provider: PublicationFormProvider | undefined) {
    getProviderForFormKeyMock.mockReturnValue(provider);
}

function arrangeSubmittingAttempt(
    form: PublicationForm,
    submission: PublicationFormSubmission,
) {
    findSubmissionByIdMock.mockResolvedValue(submission);
    findFormByIdMock.mockResolvedValue(form);
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("processSubmission", () => {
    describe("success", () => {
        it("skips the attempt without contacting the provider when the form is no longer submitting", async () => {
            // Arrange
            arrangeSubmittingAttempt(
                formWithStatus(PublicationFormStatus.Submitted),
                submissionWith(),
            );

            // Act
            const result = await processSubmission(submissionId);

            // Assert
            expect(result).toEqual({
                isSuccess: true,
                value: {
                    outcome: "skipped",
                    formStatus: PublicationFormStatus.Submitted,
                },
            });
            expect(getProviderForFormKeyMock).not.toHaveBeenCalled();
            expect(updateSubmissionMock).not.toHaveBeenCalled();
            expect(updateFormMock).not.toHaveBeenCalled();
        });

        it("publishes the notice at hand-over when the provider has no publication status to check", async () => {
            // Arrange
            const form = formWithStatus(PublicationFormStatus.Submitting);
            const submission = submissionWith();
            arrangeSubmittingAttempt(form, submission);
            const provider = providerWith();
            arrangeProvider(provider);

            // Act
            const result = await processSubmission(submissionId);

            // Assert
            expect(provider.submit).toHaveBeenCalledWith(
                serializedOutput,
                noticeAuthorEmail,
            );
            expect(updateSubmissionMock).toHaveBeenCalledWith(submission);
            expect(submission.status).toBe(
                PublicationFormSubmissionStatus.Published,
            );
            expect(submission.externalId).toBe(externalId);
            expect(updateFormMock).toHaveBeenCalledWith(form);
            expect(form.status).toBe(PublicationFormStatus.Published);
            const [dispatchedEvents] = dispatchManyMock.mock.calls[0];
            expect(dispatchedEvents).toHaveLength(1);
            expect(dispatchedEvents[0]?.type).toBe(
                PublicationFormStatusChangedEvent.type,
            );
            expect(dispatchedEvents[0]?.payload).toEqual({
                publicationFormId,
                status: PublicationFormStatus.Published,
                previousStatus: PublicationFormStatus.Submitted,
                publishedAt: expect.any(String),
            });
            expect(result).toEqual({
                isSuccess: true,
                value: {
                    outcome: "submitted",
                    formStatus: PublicationFormStatus.Published,
                },
            });
        });

        it("parks the notice as submitted when the provider has a publication status to check", async () => {
            // Arrange
            const form = formWithStatus(PublicationFormStatus.Submitting);
            const submission = submissionWith();
            arrangeSubmittingAttempt(form, submission);
            arrangeProvider(providerWith({ checkPublicationStatus: vi.fn() }));

            // Act
            const result = await processSubmission(submissionId);

            // Assert
            expect(submission.status).toBe(
                PublicationFormSubmissionStatus.Submitted,
            );
            expect(form.status).toBe(PublicationFormStatus.Submitted);
            expect(updateSubmissionMock).toHaveBeenCalledWith(submission);
            expect(updateFormMock).toHaveBeenCalledWith(form);
            expect(dispatchManyMock).not.toHaveBeenCalled();
            expect(result).toEqual({
                isSuccess: true,
                value: {
                    outcome: "submitted",
                    formStatus: PublicationFormStatus.Submitted,
                },
            });
        });

        it("parks the notice as submitted when the provider awaits an officer's confirmation for the instance", async () => {
            // Arrange
            const form = formWithStatus(PublicationFormStatus.Submitting);
            arrangeSubmittingAttempt(form, submissionWith());
            const awaitsPublicationConfirmation = vi.fn().mockReturnValue(true);
            arrangeProvider(providerWith({ awaitsPublicationConfirmation }));

            // Act
            const result = await processSubmission(submissionId, {
                concessionLaw,
            });

            // Assert
            expect(awaitsPublicationConfirmation).toHaveBeenCalledWith(
                formKey,
                {
                    concessionLaw,
                    isCorrigendum: form.isCorrigendum,
                },
            );
            expect(form.status).toBe(PublicationFormStatus.Submitted);
            expect(dispatchManyMock).not.toHaveBeenCalled();
            expect(result).toEqual({
                isSuccess: true,
                value: {
                    outcome: "submitted",
                    formStatus: PublicationFormStatus.Submitted,
                },
            });
        });

        it("parks the notice as submitted when the owner holds the publication", async () => {
            // Arrange
            const form = formWithStatus(PublicationFormStatus.Submitting);
            arrangeSubmittingAttempt(form, submissionWith());
            arrangeProvider(providerWith());

            // Act
            const result = await processSubmission(submissionId, {
                holdPublication: true,
            });

            // Assert
            expect(form.status).toBe(PublicationFormStatus.Submitted);
            expect(dispatchManyMock).not.toHaveBeenCalled();
            expect(result).toEqual({
                isSuccess: true,
                value: {
                    outcome: "submitted",
                    formStatus: PublicationFormStatus.Submitted,
                },
            });
        });

        it("records an unknown provider outcome as submitted and logs it for reconciliation", async () => {
            // Arrange
            const form = formWithStatus(PublicationFormStatus.Submitting);
            const submission = submissionWith();
            arrangeSubmittingAttempt(form, submission);
            arrangeProvider(
                providerWith({
                    checkPublicationStatus: vi.fn(),
                    submit: vi.fn().mockResolvedValue({
                        outcome: "unknown",
                        externalId: null,
                        rawResponse,
                    }),
                }),
            );

            // Act
            const result = await processSubmission(submissionId);

            // Assert
            expect(loggerErrorMock).toHaveBeenCalledWith(
                expect.any(Error),
                expect.any(String),
                expect.objectContaining({ submissionId, publicationFormId }),
            );
            expect(submission.status).toBe(
                PublicationFormSubmissionStatus.Submitted,
            );
            expect(submission.externalId).toBeNull();
            expect(result).toEqual({
                isSuccess: true,
                value: {
                    outcome: "submitted",
                    formStatus: PublicationFormStatus.Submitted,
                },
            });
        });

        it("fails the attempt and returns the form to ready-to-submit when no provider supports the form key", async () => {
            // Arrange
            const form = formWithStatus(PublicationFormStatus.Submitting);
            const submission = submissionWith();
            arrangeSubmittingAttempt(form, submission);
            arrangeProvider(undefined);

            // Act
            const result = await processSubmission(submissionId);

            // Assert
            expect(loggerErrorMock).toHaveBeenCalledWith(
                expect.any(Error),
                expect.any(String),
                expect.objectContaining({ submissionId, formKey }),
            );
            expect(submission.status).toBe(
                PublicationFormSubmissionStatus.Failed,
            );
            expect(updateSubmissionMock).toHaveBeenCalledWith(submission);
            expect(form.status).toBe(PublicationFormStatus.ReadyToSubmit);
            expect(updateFormMock).toHaveBeenCalledWith(form);
            expect(result).toEqual({
                isSuccess: true,
                value: {
                    outcome: "failed",
                    formStatus: PublicationFormStatus.ReadyToSubmit,
                },
            });
        });

        it("fails the attempt when the provider cannot submit", async () => {
            // Arrange
            const form = formWithStatus(PublicationFormStatus.Submitting);
            const submission = submissionWith();
            arrangeSubmittingAttempt(form, submission);
            arrangeProvider(providerWith({ submit: undefined }));

            // Act
            const result = await processSubmission(submissionId);

            // Assert
            expect(submission.status).toBe(
                PublicationFormSubmissionStatus.Failed,
            );
            expect(form.status).toBe(PublicationFormStatus.ReadyToSubmit);
            expect(result).toEqual({
                isSuccess: true,
                value: {
                    outcome: "failed",
                    formStatus: PublicationFormStatus.ReadyToSubmit,
                },
            });
        });

        it("fails the attempt when a serializing provider has no serialized notice", async () => {
            // Arrange
            const form = formWithStatus(PublicationFormStatus.Submitting);
            const submission = submissionWith({ serializedOutput: null });
            arrangeSubmittingAttempt(form, submission);
            const provider = providerWith({ serializeOutput: vi.fn() });
            arrangeProvider(provider);

            // Act
            const result = await processSubmission(submissionId);

            // Assert
            expect(provider.submit).not.toHaveBeenCalled();
            expect(loggerErrorMock).toHaveBeenCalledWith(
                expect.any(Error),
                expect.any(String),
                expect.objectContaining({ submissionId }),
            );
            expect(submission.status).toBe(
                PublicationFormSubmissionStatus.Failed,
            );
            expect(result).toEqual({
                isSuccess: true,
                value: {
                    outcome: "failed",
                    formStatus: PublicationFormStatus.ReadyToSubmit,
                },
            });
        });

        it("fails the attempt when the submission has no notice author email", async () => {
            // Arrange
            const form = formWithStatus(PublicationFormStatus.Submitting);
            const submission = submissionWith({ noticeAuthorEmail: null });
            arrangeSubmittingAttempt(form, submission);
            const provider = providerWith();
            arrangeProvider(provider);

            // Act
            const result = await processSubmission(submissionId);

            // Assert
            expect(provider.submit).not.toHaveBeenCalled();
            expect(loggerErrorMock).toHaveBeenCalledWith(
                expect.any(Error),
                expect.any(String),
                expect.objectContaining({ submissionId }),
            );
            expect(submission.status).toBe(
                PublicationFormSubmissionStatus.Failed,
            );
            expect(result).toEqual({
                isSuccess: true,
                value: {
                    outcome: "failed",
                    formStatus: PublicationFormStatus.ReadyToSubmit,
                },
            });
        });

        it("fails the attempt and logs the error when the provider submission throws", async () => {
            // Arrange
            const form = formWithStatus(PublicationFormStatus.Submitting);
            const submission = submissionWith();
            arrangeSubmittingAttempt(form, submission);
            const transportError = new Error("TED unreachable");
            arrangeProvider(
                providerWith({
                    submit: vi.fn().mockRejectedValue(transportError),
                }),
            );

            // Act
            const result = await processSubmission(submissionId);

            // Assert
            expect(loggerErrorMock).toHaveBeenCalledWith(
                transportError,
                expect.any(String),
                expect.objectContaining({ submissionId, formKey }),
            );
            expect(submission.status).toBe(
                PublicationFormSubmissionStatus.Failed,
            );
            expect(form.status).toBe(PublicationFormStatus.ReadyToSubmit);
            expect(result).toEqual({
                isSuccess: true,
                value: {
                    outcome: "failed",
                    formStatus: PublicationFormStatus.ReadyToSubmit,
                },
            });
        });

        it("rejects the attempt and returns the form to ready-to-submit when the provider refuses the notice", async () => {
            // Arrange
            const form = formWithStatus(PublicationFormStatus.Submitting);
            const submission = submissionWith();
            arrangeSubmittingAttempt(form, submission);
            const refusalResponse = { status: "REFUSED" };
            arrangeProvider(
                providerWith({
                    submit: vi.fn().mockResolvedValue({
                        outcome: "rejected",
                        externalId: null,
                        rawResponse: refusalResponse,
                    }),
                }),
            );

            // Act
            const result = await processSubmission(submissionId);

            // Assert
            expect(loggerWarnMock).toHaveBeenCalledWith(
                expect.any(String),
                expect.objectContaining({ submissionId, formKey }),
            );
            expect(submission.status).toBe(
                PublicationFormSubmissionStatus.Rejected,
            );
            expect(submission.providerResponse).toBe(refusalResponse);
            expect(form.status).toBe(PublicationFormStatus.ReadyToSubmit);
            expect(result).toEqual({
                isSuccess: true,
                value: {
                    outcome: "rejected",
                    formStatus: PublicationFormStatus.ReadyToSubmit,
                },
            });
        });
    });

    describe("failure", () => {
        it("returns a not found failure when the submission does not exist", async () => {
            // Arrange
            findSubmissionByIdMock.mockResolvedValue(null);

            // Act
            const result = await processSubmission(submissionId);

            // Assert
            expect(result.isSuccess).toBe(false);
            expect(result).toMatchObject({
                error: {
                    kind: failureKind.notFound,
                    resource: "publicationFormSubmission",
                },
            });
            expect(findFormByIdMock).not.toHaveBeenCalled();
        });

        it("returns a not found failure when the publication form does not exist", async () => {
            // Arrange
            findSubmissionByIdMock.mockResolvedValue(submissionWith());
            findFormByIdMock.mockResolvedValue(null);

            // Act
            const result = await processSubmission(submissionId);

            // Assert
            expect(result.isSuccess).toBe(false);
            expect(result).toMatchObject({
                error: {
                    kind: failureKind.notFound,
                    resource: "publicationForm",
                },
            });
            expect(getProviderForFormKeyMock).not.toHaveBeenCalled();
        });
    });
});
