import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    dispatchManyMock,
    findFormByIdMock,
    findManySubmissionsMock,
    getProviderForFormKeyMock,
    listProvidersMock,
    loggerErrorMock,
    loggerWarnMock,
    updateFormMock,
    updateSubmissionMock,
} = vi.hoisted(() => ({
    dispatchManyMock: vi.fn(),
    findFormByIdMock: vi.fn(),
    findManySubmissionsMock: vi.fn(),
    getProviderForFormKeyMock: vi.fn(),
    listProvidersMock: vi.fn(),
    loggerErrorMock: vi.fn(),
    loggerWarnMock: vi.fn(),
    updateFormMock: vi.fn(),
    updateSubmissionMock: vi.fn(),
}));

vi.mock("../../application/providers/provider-registry", () => ({
    getProviderForFormKey: getProviderForFormKeyMock,
    listProviders: listProvidersMock,
}));

vi.mock("../../infrastructure/publication-form-repository", () => ({
    publicationFormRepository: {
        findById: findFormByIdMock,
        update: updateFormMock,
    },
}));

vi.mock("../../infrastructure/publication-form-submission-repository", () => ({
    publicationFormSubmissionRepository: {
        findManyByStatusAndFormKinds: findManySubmissionsMock,
        update: updateSubmissionMock,
    },
}));

vi.mock("../../../infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));

vi.mock("../../../infrastructure/domain-events", () => ({
    queuedDomainEventDispatcher: { dispatchMany: dispatchManyMock },
}));

vi.mock("../../../infrastructure/logging", () => ({
    logger: { error: loggerErrorMock, warn: loggerWarnMock },
}));

import type {
    PublicationFormProvider,
    PublicationFormPublicationStatus,
} from "../../application/providers/publication-form-provider";
import { checkPendingPublications } from "../../application/publication/check-pending-publications";
import { PublicationForm } from "../../domain/publication-form";
import { PublicationFormKind } from "../../domain/publication-form-kind";
import { PublicationFormStatus } from "../../domain/publication-form-status";
import { PublicationFormSubmission } from "../../domain/publication-form-submission";
import { PublicationFormSubmissionStatus } from "../../domain/publication-form-submission-status";

const formKey = "ted:cn-19";
const providerVersion = "1.14.0";
const publicationFormId = "01970000-0000-7000-8000-000000000001";
const submissionId = "01970000-0000-7000-8000-000000000002";
const otherSubmissionId = "01970000-0000-7000-8000-000000000003";
const externalId = "00012345-2026";
const rawResponse = { status: "STOPPED" };

const emptySummary = {
    checked: 0,
    published: 0,
    notPublished: 0,
    publicationFailed: 0,
    stillPending: 0,
    failed: 0,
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
    status: PublicationFormSubmissionStatus,
    overrides: { id?: string; externalId?: string | null } = {},
): PublicationFormSubmission {
    return new PublicationFormSubmission({
        id: overrides.id ?? submissionId,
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
        serializedOutput: "<ContractNotice />",
        externalId:
            overrides.externalId === undefined
                ? externalId
                : overrides.externalId,
        providerResponse: null,
        externalPublicationNumber: null,
        publishedAt: null,
    });
}

function checkingProvider(
    checkPublicationStatus?: PublicationFormProvider["checkPublicationStatus"],
): PublicationFormProvider {
    return {
        kind: PublicationFormKind.EformsTed,
        formKeyPrefix: "ted:",
        listForms: vi.fn(),
        compileSchema: vi.fn(),
        validate: vi.fn(),
        ...(checkPublicationStatus ? { checkPublicationStatus } : {}),
    };
}

function arrangeProviderReporting(
    status: PublicationFormPublicationStatus,
): void {
    const provider = checkingProvider(vi.fn().mockResolvedValue(status));
    listProvidersMock.mockReturnValue([provider]);
    getProviderForFormKeyMock.mockReturnValue(provider);
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("checkPendingPublications", () => {
    describe("success", () => {
        it("returns an empty summary without querying when no provider checks publication status", async () => {
            // Arrange
            listProvidersMock.mockReturnValue([checkingProvider()]);

            // Act
            const summary = await checkPendingPublications();

            // Assert
            expect(summary).toStrictEqual(emptySummary);
            expect(findManySubmissionsMock).not.toHaveBeenCalled();
        });

        it("closes the attempt as failed when its form no longer exists", async () => {
            // Arrange
            arrangeProviderReporting({ outcome: "pending", rawResponse });
            const submission = submissionWith(
                PublicationFormSubmissionStatus.Submitted,
            );
            const publicationFormIds = [publicationFormId];
            findManySubmissionsMock.mockResolvedValue([submission]);
            findFormByIdMock.mockResolvedValue(null);

            // Act
            const summary = await checkPendingPublications(publicationFormIds);

            // Assert
            expect(summary).toStrictEqual({
                ...emptySummary,
                checked: 1,
                failed: 1,
            });
            expect(findManySubmissionsMock).toHaveBeenCalledWith(
                PublicationFormSubmissionStatus.Submitted,
                [PublicationFormKind.EformsTed],
                100,
                publicationFormIds,
            );
            expect(submission.status).toBe(
                PublicationFormSubmissionStatus.Failed,
            );
            expect(updateSubmissionMock).toHaveBeenCalledWith(submission);
            expect(loggerWarnMock).toHaveBeenCalledWith(expect.any(String), {
                submissionId,
                publicationFormId,
                formStatus: null,
            });
        });

        it("leaves an attempt that refuses the failed transition unwritten when its form moved on", async () => {
            // Arrange
            arrangeProviderReporting({ outcome: "pending", rawResponse });
            const submission = submissionWith(
                PublicationFormSubmissionStatus.Published,
            );
            const formStatus = PublicationFormStatus.Draft;
            findManySubmissionsMock.mockResolvedValue([submission]);
            findFormByIdMock.mockResolvedValue(formWithStatus(formStatus));

            // Act
            const summary = await checkPendingPublications();

            // Assert
            expect(summary).toStrictEqual({
                ...emptySummary,
                checked: 1,
                failed: 1,
            });
            expect(submission.status).toBe(
                PublicationFormSubmissionStatus.Published,
            );
            expect(updateSubmissionMock).not.toHaveBeenCalled();
            expect(loggerWarnMock).toHaveBeenCalledWith(expect.any(String), {
                submissionId,
                publicationFormId,
                formStatus,
            });
        });

        it("keeps an attempt pending when its form's provider no longer checks publication status", async () => {
            // Arrange
            listProvidersMock.mockReturnValue([checkingProvider(vi.fn())]);
            getProviderForFormKeyMock.mockReturnValue(checkingProvider());
            const form = formWithStatus(PublicationFormStatus.Submitted);
            findManySubmissionsMock.mockResolvedValue([
                submissionWith(PublicationFormSubmissionStatus.Submitted),
            ]);
            findFormByIdMock.mockResolvedValue(form);

            // Act
            const summary = await checkPendingPublications();

            // Assert
            expect(summary).toStrictEqual({
                ...emptySummary,
                checked: 1,
                stillPending: 1,
            });
            expect(getProviderForFormKeyMock).toHaveBeenCalledWith(formKey);
            expect(updateSubmissionMock).not.toHaveBeenCalled();
            expect(updateFormMock).not.toHaveBeenCalled();
        });

        it("counts an attempt without an external notice id as failed without asking the provider", async () => {
            // Arrange
            const checkPublicationStatus = vi.fn();
            const provider = checkingProvider(checkPublicationStatus);
            listProvidersMock.mockReturnValue([provider]);
            getProviderForFormKeyMock.mockReturnValue(provider);
            const submission = submissionWith(
                PublicationFormSubmissionStatus.Submitted,
                { externalId: null },
            );
            findManySubmissionsMock.mockResolvedValue([submission]);
            findFormByIdMock.mockResolvedValue(
                formWithStatus(PublicationFormStatus.Submitted),
            );

            // Act
            const summary = await checkPendingPublications();

            // Assert
            expect(summary).toStrictEqual({
                ...emptySummary,
                checked: 1,
                failed: 1,
            });
            expect(checkPublicationStatus).not.toHaveBeenCalled();
            expect(submission.status).toBe(
                PublicationFormSubmissionStatus.Submitted,
            );
            expect(loggerErrorMock).toHaveBeenCalledWith(
                expect.any(Error),
                expect.any(String),
                { submissionId, publicationFormId },
            );
        });

        it("counts an attempt whose check throws as failed and carries on with the next one", async () => {
            // Arrange
            const provider = checkingProvider(vi.fn());
            listProvidersMock.mockReturnValue([provider]);
            getProviderForFormKeyMock.mockReturnValue(checkingProvider());
            const lookupError = new Error("Connection reset.");
            findManySubmissionsMock.mockResolvedValue([
                submissionWith(PublicationFormSubmissionStatus.Submitted),
                submissionWith(PublicationFormSubmissionStatus.Submitted, {
                    id: otherSubmissionId,
                }),
            ]);
            findFormByIdMock
                .mockRejectedValueOnce(lookupError)
                .mockResolvedValueOnce(
                    formWithStatus(PublicationFormStatus.Submitted),
                );

            // Act
            const summary = await checkPendingPublications();

            // Assert
            expect(summary).toStrictEqual({
                ...emptySummary,
                checked: 2,
                stillPending: 1,
                failed: 1,
            });
            expect(loggerErrorMock).toHaveBeenCalledWith(
                lookupError,
                "publication-forms.publication-check.submission-failed",
                { submissionId, publicationFormId },
            );
        });

        it("counts a published report the attempt cannot apply as failed without writing", async () => {
            // Arrange
            arrangeProviderReporting({
                outcome: "published",
                publicationNumber: "123456-2026",
                publishedAt: new Date("2026-10-10T08:00:00.000Z"),
                rawResponse,
            });
            const submission = submissionWith(
                PublicationFormSubmissionStatus.Failed,
            );
            findManySubmissionsMock.mockResolvedValue([submission]);
            findFormByIdMock.mockResolvedValue(
                formWithStatus(PublicationFormStatus.Submitted),
            );

            // Act
            const summary = await checkPendingPublications();

            // Assert
            expect(summary).toStrictEqual({
                ...emptySummary,
                checked: 1,
                failed: 1,
            });
            expect(updateSubmissionMock).not.toHaveBeenCalled();
            expect(updateFormMock).not.toHaveBeenCalled();
            expect(dispatchManyMock).not.toHaveBeenCalled();
            expect(loggerErrorMock).toHaveBeenCalledWith(
                expect.any(Error),
                expect.any(String),
                expect.objectContaining({
                    submissionId,
                    publicationFormId,
                    outcome: "published",
                    submissionStatus: PublicationFormSubmissionStatus.Failed,
                }),
            );
        });

        it("counts a not-published report the attempt cannot apply as failed without writing", async () => {
            // Arrange
            arrangeProviderReporting({ outcome: "notPublished", rawResponse });
            findManySubmissionsMock.mockResolvedValue([
                submissionWith(PublicationFormSubmissionStatus.Failed),
            ]);
            findFormByIdMock.mockResolvedValue(
                formWithStatus(PublicationFormStatus.Submitted),
            );

            // Act
            const summary = await checkPendingPublications();

            // Assert
            expect(summary).toStrictEqual({
                ...emptySummary,
                checked: 1,
                failed: 1,
            });
            expect(updateSubmissionMock).not.toHaveBeenCalled();
            expect(updateFormMock).not.toHaveBeenCalled();
            expect(dispatchManyMock).not.toHaveBeenCalled();
            expect(loggerErrorMock).toHaveBeenCalledWith(
                expect.any(Error),
                expect.any(String),
                expect.objectContaining({ outcome: "notPublished" }),
            );
        });

        it("counts a validation-failed report the attempt cannot apply as failed without writing", async () => {
            // Arrange
            arrangeProviderReporting({
                outcome: "validationFailed",
                rawResponse,
            });
            findManySubmissionsMock.mockResolvedValue([
                submissionWith(PublicationFormSubmissionStatus.Failed),
            ]);
            findFormByIdMock.mockResolvedValue(
                formWithStatus(PublicationFormStatus.Submitted),
            );

            // Act
            const summary = await checkPendingPublications();

            // Assert
            expect(summary).toStrictEqual({
                ...emptySummary,
                checked: 1,
                failed: 1,
            });
            expect(updateSubmissionMock).not.toHaveBeenCalled();
            expect(updateFormMock).not.toHaveBeenCalled();
            expect(dispatchManyMock).not.toHaveBeenCalled();
            expect(loggerErrorMock).toHaveBeenCalledWith(
                expect.any(Error),
                expect.any(String),
                expect.objectContaining({ outcome: "publicationFailed" }),
            );
        });
    });
});
