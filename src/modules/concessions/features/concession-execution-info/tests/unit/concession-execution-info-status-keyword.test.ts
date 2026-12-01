import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared/domain";
import { concessionExecutionInfoStatusKeyword } from "../../application/concession-execution-info-status-keyword";

describe("concessionExecutionInfoStatusKeyword", () => {
    describe("success", () => {
        it("names the checkpoint ready for publication rather than ready to submit", () => {
            // Act
            const keyword = concessionExecutionInfoStatusKeyword(
                PublicationFormStatus.ReadyToSubmit,
            );

            // Assert
            expect(keyword).toBe(
                str.concessions.executionInfo.statuses.readyToSubmit,
            );
        });

        it.each([
            {
                status: PublicationFormStatus.Submitting,
                keyword: str.concessions.executionInfo.statuses.submitting,
            },
            {
                status: PublicationFormStatus.Submitted,
                keyword: str.concessions.executionInfo.statuses.submitted,
            },
        ])(
            "names the $status transient as publishing",
            ({ status, keyword }) => {
                // Act
                const result = concessionExecutionInfoStatusKeyword(status);

                // Assert
                expect(result).toBe(keyword);
            },
        );

        it.each([
            {
                status: PublicationFormStatus.Draft,
                keyword: str.publicationForms.statuses.draft,
            },
            {
                status: PublicationFormStatus.Published,
                keyword: str.publicationForms.statuses.published,
            },
            {
                status: PublicationFormStatus.PublicationFailed,
                keyword: str.publicationForms.statuses.publicationFailed,
            },
        ])("delegates $status to the shared label", ({ status, keyword }) => {
            // Act
            const result = concessionExecutionInfoStatusKeyword(status);

            // Assert
            expect(result).toBe(keyword);
        });
    });
});
