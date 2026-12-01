import { describe, expect, it } from "vitest";

import {
    isFailedPublicationAttempt,
    isValidPublicationFormStatus,
    PublicationFormStatus,
} from "../../domain/publication-form-status";

describe("isFailedPublicationAttempt", () => {
    describe("success", () => {
        it("reports a notice the provider's validation refused", () => {
            // Act
            const isFailed = isFailedPublicationAttempt(
                PublicationFormStatus.PublicationFailed,
                PublicationFormStatus.Submitted,
            );

            // Assert
            expect(isFailed).toBe(true);
        });

        it("reports a submitted notice the provider stopped, which reopens the form", () => {
            // Act
            const isFailed = isFailedPublicationAttempt(
                PublicationFormStatus.ReadyToSubmit,
                PublicationFormStatus.Submitted,
            );

            // Assert
            expect(isFailed).toBe(true);
        });

        it("reports an attempt that failed while it was still submitting", () => {
            // Act
            const isFailed = isFailedPublicationAttempt(
                PublicationFormStatus.ReadyToSubmit,
                PublicationFormStatus.Submitting,
            );

            // Assert
            expect(isFailed).toBe(true);
        });

        it("does not report the ordinary validation checkpoint of a draft", () => {
            // Act
            const isFailed = isFailedPublicationAttempt(
                PublicationFormStatus.ReadyToSubmit,
                PublicationFormStatus.Draft,
            );

            // Assert
            expect(isFailed).toBe(false);
        });

        it("does not report a revalidation after an earlier publication failure", () => {
            // Act
            const isFailed = isFailedPublicationAttempt(
                PublicationFormStatus.ReadyToSubmit,
                PublicationFormStatus.PublicationFailed,
            );

            // Assert
            expect(isFailed).toBe(false);
        });

        // An event queued before previousStatus existed carries none, and a
        // ReadyToSubmit with no transition to read must not be treated as a
        // failure: doing so would return an already-published owner to draft.
        it("does not report a ready-to-submit event that carries no previous status", () => {
            // Act
            const isFailed = isFailedPublicationAttempt(
                PublicationFormStatus.ReadyToSubmit,
                null,
            );

            // Assert
            expect(isFailed).toBe(false);
        });

        // A withdrawal reopens the form on the very transition a stopped notice
        // takes, and the withdrawing use case has already returned its own
        // owner in its own transaction. Reading this as a failure would send a
        // second return racing the first.
        it("does not report a submitted notice the officer withdrew", () => {
            // Act
            const isFailed = isFailedPublicationAttempt(
                PublicationFormStatus.ReadyToSubmit,
                PublicationFormStatus.Submitted,
                true,
            );

            // Assert
            expect(isFailed).toBe(false);
        });

        // The withdrawal flag excuses only the reopening transition. A notice
        // the publisher's validation refused is a genuine failure whatever
        // happened afterwards, so its owner must still be returned to draft.
        it("reports a refused notice even when the event is marked withdrawn", () => {
            // Act
            const isFailed = isFailedPublicationAttempt(
                PublicationFormStatus.PublicationFailed,
                PublicationFormStatus.Submitted,
                true,
            );

            // Assert
            expect(isFailed).toBe(true);
        });

        it.each([
            PublicationFormStatus.Draft,
            PublicationFormStatus.Submitting,
            PublicationFormStatus.Submitted,
            PublicationFormStatus.Published,
        ])("does not report the %s destination", (status) => {
            // Act
            const isFailed = isFailedPublicationAttempt(
                status,
                PublicationFormStatus.Submitted,
            );

            // Assert
            expect(isFailed).toBe(false);
        });
    });
});

describe("isValidPublicationFormStatus", () => {
    describe("success", () => {
        it("returns true for a known status", () => {
            // Arrange
            const status = PublicationFormStatus.Published;

            // Act
            const isValid = isValidPublicationFormStatus(status);

            // Assert
            expect(isValid).toBe(true);
        });

        it("returns false for an unknown status", () => {
            // Arrange
            const status = "archived";

            // Act
            const isValid = isValidPublicationFormStatus(status);

            // Assert
            expect(isValid).toBe(false);
        });
    });
});
