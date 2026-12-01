import { describe, expect, it, vi } from "vitest";

import { failure, failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { applyContactDetailsUpdates } from "../../application/concedent-contact-details/apply-contact-details-updates";
import type { ContactDetailsItemInput } from "../../application/concedent-contact-details/contact-details.validation";
import type { ConcedentContactDetails } from "../../domain/concedent-contact-details";
import { ConcedentContactDetailsType } from "../../domain/concedent-contact-details-type";

function buildExisting(
    type: ConcedentContactDetailsType,
    update: () => unknown = () => ({ isSuccess: true }),
): ConcedentContactDetails {
    return {
        type,
        update: vi.fn(update),
    } as unknown as ConcedentContactDetails;
}

function buildInput(
    type: ConcedentContactDetailsType,
): ContactDetailsItemInput {
    return { type } as unknown as ContactDetailsItemInput;
}

describe("applyContactDetailsUpdates", () => {
    describe("failure", () => {
        it("reports a required contact-details issue when an existing record has no incoming values", () => {
            // Arrange
            const existing = [
                buildExisting(ConcedentContactDetailsType.Concedent),
            ];

            // Act
            const result = applyContactDetailsUpdates(existing, []);

            // Assert
            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["contactDetails"]],
            });
        });

        it("returns the domain failure of the first record that cannot be updated", () => {
            // Arrange
            const domainFailure = failure({
                kind: failureKind.validation,
                messageKeyword: "domain.rejected",
                issues: [],
            });
            const existing = [
                buildExisting(
                    ConcedentContactDetailsType.Concedent,
                    () => domainFailure,
                ),
            ];
            const inputs = [buildInput(ConcedentContactDetailsType.Concedent)];

            // Act
            const result = applyContactDetailsUpdates(existing, inputs);

            // Assert
            expect(result).toBe(domainFailure);
        });

        it("reports an invalid contact-details issue for incoming values with no existing record", () => {
            // Arrange
            const existing = [
                buildExisting(ConcedentContactDetailsType.Concedent),
            ];
            const inputs = [
                buildInput(ConcedentContactDetailsType.Concedent),
                buildInput(ConcedentContactDetailsType.Service),
            ];

            // Act
            const result = applyContactDetailsUpdates(existing, inputs);

            // Assert
            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["contactDetails"]],
            });
        });
    });
});
