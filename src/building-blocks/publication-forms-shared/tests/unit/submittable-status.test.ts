import { describe, expect, it } from "vitest";

import { expectFailureResult } from "@/tests/default-assertions";
import { keywords } from "../../../domain/domain-keywords";
import { failureKind } from "../../../domain/result";
import { checkSubmittableStatus } from "../../application/submission/submittable-status";
import { PublicationForm } from "../../domain/publication-form";
import { PublicationFormKind } from "../../domain/publication-form-kind";
import { PublicationFormStatus } from "../../domain/publication-form-status";

const formKey = "bg:bgp001";
const providerVersion = "v1";

describe("checkSubmittableStatus", () => {
    describe("failure", () => {
        it("rejects a form whose submission is already in flight", () => {
            // Arrange
            const form = new PublicationForm({
                id: "01970000-0000-7000-8000-000000000021",
                formKey,
                kind: PublicationFormKind.BgNational,
                providerVersion,
                status: PublicationFormStatus.Submitting,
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

            // Act
            const result = checkSubmittableStatus(form);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.submissionInFlight,
            );
        });

        it("rejects a form that has already been submitted", () => {
            // Arrange
            const form = new PublicationForm({
                id: "01970000-0000-7000-8000-000000000022",
                formKey,
                kind: PublicationFormKind.BgNational,
                providerVersion,
                status: PublicationFormStatus.Submitted,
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

            // Act
            const result = checkSubmittableStatus(form);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.invalidStatusTransition,
            );
        });
    });
});
