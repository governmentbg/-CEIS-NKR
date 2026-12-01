import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    createSubmissionMock,
    dispatchManyMock,
    executeInTransactionMock,
    findFormByIdMock,
    findLatestAttemptMock,
    getProviderForFormKeyMock,
    isUniqueConstraintViolationMock,
    updateFormMock,
    validateMock,
} = vi.hoisted(() => ({
    createSubmissionMock: vi.fn(),
    dispatchManyMock: vi.fn(),
    executeInTransactionMock: vi.fn(),
    findFormByIdMock: vi.fn(),
    findLatestAttemptMock: vi.fn(),
    getProviderForFormKeyMock: vi.fn(),
    isUniqueConstraintViolationMock: vi.fn(),
    updateFormMock: vi.fn(),
    validateMock: vi.fn(),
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
        create: createSubmissionMock,
        findLatestAttempt: findLatestAttemptMock,
    },
}));

vi.mock("../../../infrastructure/database", () => ({
    executeInTransaction: executeInTransactionMock,
    isUniqueConstraintViolation: isUniqueConstraintViolationMock,
}));

vi.mock("../../../infrastructure/domain-events", () => ({
    queuedDomainEventDispatcher: { dispatchMany: dispatchManyMock },
}));

vi.mock("../../../infrastructure/logging", () => ({
    logger: { error: vi.fn(), warn: vi.fn() },
}));

import { keywords } from "../../../domain/domain-keywords";
import { failureKind } from "../../../domain/result";
import type { PublicationFormProvider } from "../../application/providers/publication-form-provider";
import { submitDraft } from "../../application/submission/submit-draft";
import { PublicationForm } from "../../domain/publication-form";
import { answerKey } from "../../domain/publication-form-answers";
import { PublicationFormKind } from "../../domain/publication-form-kind";
import { PublicationFormStatus } from "../../domain/publication-form-status";
import { PublicationFormSubmissionStatus } from "../../domain/publication-form-submission-status";
import type { PublicationFormValidationReport } from "../../domain/publication-form-validation";

const formKey = "ted:cn-19";
const providerVersion = "1.14.0";
const publicationFormId = "01970000-0000-7000-8000-000000000001";
const noticeAuthorEmail = "author@example.bg";
const checkedAt = "2026-10-14T10:00:00.000Z";

const passedReport: PublicationFormValidationReport = {
    passed: true,
    issues: [],
    checkedAt,
};

const failedReport: PublicationFormValidationReport = {
    passed: false,
    issues: [],
    checkedAt,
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

function providerWith(
    overrides: Partial<PublicationFormProvider> = {},
): PublicationFormProvider {
    return {
        kind: PublicationFormKind.EformsTed,
        formKeyPrefix: "ted:",
        listForms: vi.fn(),
        compileSchema: vi.fn(),
        validate: validateMock,
        ...overrides,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    executeInTransactionMock.mockImplementation((work: () => Promise<void>) =>
        work(),
    );
    isUniqueConstraintViolationMock.mockReturnValue(false);
    findLatestAttemptMock.mockResolvedValue(0);
    validateMock.mockResolvedValue(passedReport);
    getProviderForFormKeyMock.mockReturnValue(providerWith());
});

describe("submitDraft", () => {
    describe("success", () => {
        it("creates the first attempt for a valid draft and returns its submission id", async () => {
            // Arrange
            const form = formWithStatus(PublicationFormStatus.Draft);
            findFormByIdMock.mockResolvedValue(form);

            // Act
            const result = await submitDraft(
                publicationFormId,
                noticeAuthorEmail,
            );

            // Assert
            expect(validateMock).toHaveBeenCalledTimes(1);
            expect(form.status).toBe(PublicationFormStatus.Submitting);
            expect(createSubmissionMock).toHaveBeenCalledTimes(1);
            const [submission] = createSubmissionMock.mock.calls[0];
            expect(submission.attempt).toBe(1);
            expect(submission.status).toBe(
                PublicationFormSubmissionStatus.Submitting,
            );
            expect(submission.noticeAuthorEmail).toBe(noticeAuthorEmail);
            expect(updateFormMock).toHaveBeenCalledWith(form);
            expect(dispatchManyMock).toHaveBeenCalledTimes(1);
            expect(result).toEqual({
                isSuccess: true,
                value: {
                    outcome: "submitted",
                    submissionId: submission.id,
                },
            });
        });

        it("validates and freezes the answers without the ones the provider clears as hidden", async () => {
            // Arrange
            const form = formWithStatus(PublicationFormStatus.Draft);
            const visibleAnswers = {
                ...form.answers,
                values: { [answerKey("visibleField")]: "kept" },
            };
            const clearHiddenAnswersMock = vi
                .fn()
                .mockReturnValue(visibleAnswers);
            findFormByIdMock.mockResolvedValue(form);
            getProviderForFormKeyMock.mockReturnValue(
                providerWith({ clearHiddenAnswers: clearHiddenAnswersMock }),
            );

            // Act
            const result = await submitDraft(
                publicationFormId,
                noticeAuthorEmail,
            );

            // Assert
            expect(result.isSuccess).toBe(true);
            expect(validateMock).toHaveBeenCalledWith(
                visibleAnswers,
                expect.anything(),
            );
            expect(form.answers.values).toEqual(visibleAnswers.values);
            const [submission] = createSubmissionMock.mock.calls[0];
            expect(submission.submittedAnswers.values).toEqual(
                visibleAnswers.values,
            );
        });

        it("skips revalidation for a ready-to-submit checkpoint whose answers are unchanged", async () => {
            // Arrange
            findFormByIdMock.mockResolvedValue(
                formWithStatus(PublicationFormStatus.ReadyToSubmit),
            );

            // Act
            const result = await submitDraft(
                publicationFormId,
                noticeAuthorEmail,
            );

            // Assert
            expect(validateMock).not.toHaveBeenCalled();
            expect(createSubmissionMock).toHaveBeenCalledTimes(1);
            expect(result.isSuccess).toBe(true);
        });

        it("returns the validation report without creating an attempt when the provider rejects the answers", async () => {
            // Arrange
            findFormByIdMock.mockResolvedValue(
                formWithStatus(PublicationFormStatus.Draft),
            );
            validateMock.mockResolvedValue(failedReport);

            // Act
            const result = await submitDraft(
                publicationFormId,
                noticeAuthorEmail,
            );

            // Assert
            expect(createSubmissionMock).not.toHaveBeenCalled();
            expect(updateFormMock).not.toHaveBeenCalled();
            expect(result).toEqual({
                isSuccess: true,
                value: { outcome: "validationFailed", report: failedReport },
            });
        });
    });

    describe("failure", () => {
        it("returns a not found failure when the publication form does not exist", async () => {
            // Arrange
            findFormByIdMock.mockResolvedValue(null);

            // Act
            const result = await submitDraft(
                publicationFormId,
                noticeAuthorEmail,
            );

            // Assert
            expect(result.isSuccess).toBe(false);
            expect(result).toMatchObject({
                error: {
                    kind: failureKind.notFound,
                    messageKeyword: keywords.publicationForms.errors.notFound,
                    resource: "publicationForm",
                },
            });
            expect(validateMock).not.toHaveBeenCalled();
        });

        it("returns a validation failure without contacting the provider when no provider supports the form key", async () => {
            // Arrange
            findFormByIdMock.mockResolvedValue(
                formWithStatus(PublicationFormStatus.Draft),
            );
            getProviderForFormKeyMock.mockReturnValue(undefined);

            // Act
            const result = await submitDraft(
                publicationFormId,
                noticeAuthorEmail,
            );

            // Assert
            expect(result.isSuccess).toBe(false);
            expect(result).toMatchObject({
                error: {
                    kind: failureKind.validation,
                    messageKeyword:
                        keywords.publicationForms.errors.unknownForm,
                },
            });
            expect(createSubmissionMock).not.toHaveBeenCalled();
        });

        it("returns a validation failure without writing an attempt when the notice author email is invalid", async () => {
            // Arrange
            findFormByIdMock.mockResolvedValue(
                formWithStatus(PublicationFormStatus.Draft),
            );
            const invalidEmail = "not-an-email";

            // Act
            const result = await submitDraft(publicationFormId, invalidEmail);

            // Assert
            expect(result.isSuccess).toBe(false);
            expect(result).toMatchObject({
                error: { kind: failureKind.validation },
            });
            expect(createSubmissionMock).not.toHaveBeenCalled();
            expect(updateFormMock).not.toHaveBeenCalled();
            expect(dispatchManyMock).not.toHaveBeenCalled();
        });

        it("returns a submission-in-flight failure when a concurrent submit already holds the attempt number", async () => {
            // Arrange
            findFormByIdMock.mockResolvedValue(
                formWithStatus(PublicationFormStatus.Draft),
            );
            const uniqueViolation = new Error("unique constraint");
            executeInTransactionMock.mockRejectedValue(uniqueViolation);
            isUniqueConstraintViolationMock.mockReturnValue(true);

            // Act
            const result = await submitDraft(
                publicationFormId,
                noticeAuthorEmail,
            );

            // Assert
            expect(isUniqueConstraintViolationMock).toHaveBeenCalledWith(
                uniqueViolation,
            );
            expect(dispatchManyMock).not.toHaveBeenCalled();
            expect(result).toMatchObject({
                error: {
                    kind: failureKind.state,
                    messageKeyword:
                        keywords.publicationForms.errors.submissionInFlight,
                },
            });
        });

        it("returns a validation service failure without writing an attempt when the provider cannot serialize the notice", async () => {
            // Arrange
            findFormByIdMock.mockResolvedValue(
                formWithStatus(PublicationFormStatus.Draft),
            );
            getProviderForFormKeyMock.mockReturnValue(
                providerWith({
                    serializeOutput: vi
                        .fn()
                        .mockRejectedValue(new Error("serializer crashed")),
                }),
            );

            // Act
            const result = await submitDraft(
                publicationFormId,
                noticeAuthorEmail,
            );

            // Assert
            expect(result).toMatchObject({
                isSuccess: false,
                error: {
                    kind: failureKind.state,
                    messageKeyword:
                        keywords.publicationForms.errors.validationServiceError,
                },
            });
            expect(createSubmissionMock).not.toHaveBeenCalled();
            expect(updateFormMock).not.toHaveBeenCalled();
            expect(dispatchManyMock).not.toHaveBeenCalled();
        });

        it("rethrows a transaction error that is not a unique constraint violation", async () => {
            // Arrange
            findFormByIdMock.mockResolvedValue(
                formWithStatus(PublicationFormStatus.Draft),
            );
            const databaseError = new Error("connection lost");
            executeInTransactionMock.mockRejectedValue(databaseError);

            // Act
            const responsePromise = submitDraft(
                publicationFormId,
                noticeAuthorEmail,
            );

            // Assert
            await expect(responsePromise).rejects.toBe(databaseError);
        });
    });
});
