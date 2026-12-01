import { describe, expect, it } from "vitest";

import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import type { PublicationFormAnswers } from "../../domain";
import { PublicationFormSubmittedEvent } from "../../domain/domain-events";
import { PublicationFormSubmission } from "../../domain/publication-form-submission";
import { PublicationFormSubmissionStatus } from "../../domain/publication-form-submission-status";
import { TedPublicationFormKey } from "../../domain/ted-form-keys";

const publicationFormId = "3fa85f64-5717-4562-b3fc-2c963f66afa6";
const providerVersion = "1.14.0";
const noticeAuthorEmail = "author@example.test";

function emptyAnswers(): PublicationFormAnswers {
    return {
        formKey: TedPublicationFormKey.ConcessionNotice,
        providerVersion,
        values: {},
        repeatableInstances: {},
    };
}

function createSubmittingAttempt(): PublicationFormSubmission {
    const result = PublicationFormSubmission.create({
        publicationFormId,
        attempt: 1,
        providerVersion,
        noticeAuthorEmail,
        submittedAnswers: emptyAnswers(),
        status: PublicationFormSubmissionStatus.Submitting,
    });
    expectSuccessResult(result);

    return result.value.submission;
}

describe("PublicationFormSubmission.create", () => {
    describe("success", () => {
        it("emits PublicationFormSubmittedEvent carrying the form and submission ids", () => {
            // Act
            const result = PublicationFormSubmission.create({
                publicationFormId,
                attempt: 1,
                providerVersion,
                noticeAuthorEmail,
                submittedAnswers: emptyAnswers(),
                status: PublicationFormSubmissionStatus.Submitting,
            });

            // Assert
            expectSuccessResult(result);
            const { submission, domainEvents } = result.value;
            expect(submission.noticeAuthorEmail).toBe(noticeAuthorEmail);
            expect(domainEvents).toHaveLength(1);
            expect(domainEvents[0]?.type).toBe(
                PublicationFormSubmittedEvent.type,
            );
            expect(domainEvents[0]?.payload).toEqual({
                publicationFormId,
                submissionId: submission.id,
            });
        });
    });

    describe("failure", () => {
        it("rejects an attempt number below one", () => {
            // Act
            const result = PublicationFormSubmission.create({
                publicationFormId,
                attempt: 0,
                providerVersion,
                noticeAuthorEmail,
                submittedAnswers: emptyAnswers(),
            });

            // Assert
            expectFailureResult(result);
        });

        it("rejects an empty notice author email", () => {
            // Act
            const result = PublicationFormSubmission.create({
                publicationFormId,
                attempt: 1,
                providerVersion,
                noticeAuthorEmail: " ",
                submittedAnswers: emptyAnswers(),
            });

            // Assert
            expectFailureResult(result);
        });

        it("rejects a malformed notice author email", () => {
            // Act
            const result = PublicationFormSubmission.create({
                publicationFormId,
                attempt: 1,
                providerVersion,
                noticeAuthorEmail: "not-an-email",
                submittedAnswers: emptyAnswers(),
            });

            // Assert
            expectFailureResult(result);
        });
    });
});

describe("PublicationFormSubmission.markSubmitted", () => {
    describe("success", () => {
        it("stores the external id and the provider response", () => {
            // Arrange
            const submission = createSubmittingAttempt();
            const externalId = "4039abd1-af19-42cf-bce0-7c55806601e8";
            const providerResponse = {
                success: true,
                validationReportUrl: "url",
            };

            // Act
            const result = submission.markSubmitted(
                externalId,
                providerResponse,
            );

            // Assert
            expectSuccessResult(result);
            expect(submission.status).toBe(
                PublicationFormSubmissionStatus.Submitted,
            );
            expect(submission.externalId).toBe(externalId);
            expect(submission.providerResponse).toEqual(providerResponse);
        });
    });

    describe("failure", () => {
        it("rejects a terminal submission", () => {
            // Arrange
            const submission = createSubmittingAttempt();
            submission.markFailed();

            // Act
            const result = submission.markSubmitted("id", {});

            // Assert
            expectFailureResult(result);
        });
    });
});

describe("PublicationFormSubmission.markRejected", () => {
    describe("success", () => {
        it("stores the rejecting response", () => {
            // Arrange
            const submission = createSubmittingAttempt();
            const providerResponse = {
                success: false,
                validationReportUrl: "url",
            };

            // Act
            const result = submission.markRejected(providerResponse);

            // Assert
            expectSuccessResult(result);
            expect(submission.status).toBe(
                PublicationFormSubmissionStatus.Rejected,
            );
            expect(submission.providerResponse).toEqual(providerResponse);
        });
    });

    describe("failure", () => {
        it("rejects a terminal submission", () => {
            // Arrange
            const submission = createSubmittingAttempt();
            submission.markFailed();

            // Act
            const result = submission.markRejected({});

            // Assert
            expectFailureResult(result);
            expect(submission.status).toBe(
                PublicationFormSubmissionStatus.Failed,
            );
        });
    });
});

describe("PublicationFormSubmission.markPublicationFailed", () => {
    describe("success", () => {
        it("stores the failing provider status response", () => {
            // Arrange
            const submission = createSubmittingAttempt();
            submission.markSubmitted(
                "4039abd1-af19-42cf-bce0-7c55806601e8",
                {},
            );
            const providerResponse = {
                content: [{ status: "VALIDATION_FAILED" }],
            };

            // Act
            const result = submission.markPublicationFailed(providerResponse);

            // Assert
            expectSuccessResult(result);
            expect(submission.status).toBe(
                PublicationFormSubmissionStatus.PublicationFailed,
            );
            expect(submission.providerResponse).toEqual(providerResponse);
        });
    });

    describe("failure", () => {
        it("rejects a terminal submission", () => {
            // Arrange
            const submission = createSubmittingAttempt();
            submission.markFailed();

            // Act
            const result = submission.markPublicationFailed({});

            // Assert
            expectFailureResult(result);
        });
    });
});

describe("PublicationFormSubmission.markPublished", () => {
    describe("success", () => {
        it("stores the external publication number and the provider response", () => {
            // Arrange
            const submission = createSubmittingAttempt();
            submission.markSubmitted(
                "4039abd1-af19-42cf-bce0-7c55806601e8",
                {},
            );
            const externalPublicationNumber = "00123456-2026";
            const providerResponse = { content: [{ status: "PUBLISHED" }] };
            const publishedAt = new Date("2025-07-11T09:00:00.000Z");

            // Act
            const result = submission.markPublished(
                externalPublicationNumber,
                publishedAt,
                providerResponse,
            );

            // Assert
            expectSuccessResult(result);
            expect(submission.status).toBe(
                PublicationFormSubmissionStatus.Published,
            );
            expect(submission.externalPublicationNumber).toBe(
                externalPublicationNumber,
            );
            expect(submission.publishedAt).toBe(publishedAt);
            expect(submission.providerResponse).toEqual(providerResponse);
        });
    });

    describe("failure", () => {
        it("rejects a terminal submission", () => {
            // Arrange
            const submission = createSubmittingAttempt();
            submission.markFailed();

            // Act
            const result = submission.markPublished(
                "00123456-2026",
                new Date("2025-07-11T09:00:00.000Z"),
                {},
            );

            // Assert
            expectFailureResult(result);
        });
    });
});

describe("PublicationFormSubmission.attachSerializedOutput", () => {
    describe("success", () => {
        it("stores the serialized notice document", () => {
            // Arrange
            const submission = createSubmittingAttempt();
            const serializedOutput = "<ContractNotice/>";

            // Act
            const result = submission.attachSerializedOutput(serializedOutput);

            // Assert
            expectSuccessResult(result);
            expect(submission.serializedOutput).toBe(serializedOutput);
        });
    });

    describe("failure", () => {
        it("rejects a terminal submission", () => {
            // Arrange
            const submission = createSubmittingAttempt();
            submission.markFailed();

            // Act
            const result =
                submission.attachSerializedOutput("<ContractNotice/>");

            // Assert
            expectFailureResult(result);
            expect(submission.serializedOutput).toBeNull();
        });
    });
});

describe("PublicationFormSubmission.markValidationFailed", () => {
    describe("success", () => {
        it("stores the validation report and marks the attempt as validation failed", () => {
            // Arrange
            const submission = createSubmittingAttempt();
            const validationReport = {
                passed: false,
                issues: [],
                checkedAt: "2025-07-11T09:00:00.000Z",
            };

            // Act
            const result = submission.markValidationFailed(validationReport);

            // Assert
            expectSuccessResult(result);
            expect(submission.status).toBe(
                PublicationFormSubmissionStatus.ValidationFailed,
            );
            expect(submission.validationReport).toEqual(validationReport);
        });
    });

    describe("failure", () => {
        it("rejects a terminal submission", () => {
            // Arrange
            const submission = createSubmittingAttempt();
            submission.markFailed();
            const validationReport = {
                passed: false,
                issues: [],
                checkedAt: "2025-07-11T09:00:00.000Z",
            };

            // Act
            const result = submission.markValidationFailed(validationReport);

            // Assert
            expectFailureResult(result);
            expect(submission.validationReport).toBeNull();
        });
    });
});

describe("PublicationFormSubmission.markFailed", () => {
    describe("success", () => {
        it("marks an in-flight attempt as failed", () => {
            // Arrange
            const submission = createSubmittingAttempt();

            // Act
            const result = submission.markFailed();

            // Assert
            expectSuccessResult(result);
            expect(submission.status).toBe(
                PublicationFormSubmissionStatus.Failed,
            );
        });
    });

    describe("failure", () => {
        it("rejects a terminal submission", () => {
            // Arrange
            const submission = createSubmittingAttempt();
            submission.markWithdrawn();

            // Act
            const result = submission.markFailed();

            // Assert
            expectFailureResult(result);
            expect(submission.status).toBe(
                PublicationFormSubmissionStatus.Withdrawn,
            );
        });
    });
});

describe("PublicationFormSubmission.markWithdrawn", () => {
    describe("success", () => {
        it("marks an in-flight attempt as withdrawn", () => {
            // Arrange
            const submission = createSubmittingAttempt();

            // Act
            const result = submission.markWithdrawn();

            // Assert
            expectSuccessResult(result);
            expect(submission.status).toBe(
                PublicationFormSubmissionStatus.Withdrawn,
            );
        });
    });

    describe("failure", () => {
        it("rejects a terminal submission", () => {
            // Arrange
            const submission = createSubmittingAttempt();
            submission.markFailed();

            // Act
            const result = submission.markWithdrawn();

            // Assert
            expectFailureResult(result);
            expect(submission.status).toBe(
                PublicationFormSubmissionStatus.Failed,
            );
        });
    });
});
