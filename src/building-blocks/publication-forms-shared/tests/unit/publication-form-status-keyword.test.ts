import { describe, expect, it } from "vitest";

import { str } from "../../../application/localization/keywords";
import { PublicationFormStatus } from "../../domain/publication-form-status";
import { publicationFormStatusKeyword } from "../../presentation/publication-form-status-keyword";

describe("publicationFormStatusKeyword", () => {
    describe("success", () => {
        // An internal-only form is never published anywhere, so its terminal
        // status reads as finalized instead
        // (docs/adr/0014-zpb-zv-concession-lot-forms.md).
        it("reads a published internal-only form as finalized", () => {
            // Act
            const keyword = publicationFormStatusKeyword(
                PublicationFormStatus.Published,
                { isInternalOnly: true },
            );

            // Assert
            expect(keyword).toBe(str.publicationForms.statuses.finalized);
        });

        it("keeps the published label when no internal-only option is given", () => {
            // Act
            const keyword = publicationFormStatusKeyword(
                PublicationFormStatus.Published,
            );

            // Assert
            expect(keyword).toBe(str.publicationForms.statuses.published);
        });

        it("keeps the published label when the form is explicitly not internal-only", () => {
            // Act
            const keyword = publicationFormStatusKeyword(
                PublicationFormStatus.Published,
                { isInternalOnly: false },
            );

            // Assert
            expect(keyword).toBe(str.publicationForms.statuses.published);
        });

        // The transient states describe the pipeline honestly for both
        // families, so only the terminal Published label diverges.
        it.each([
            [PublicationFormStatus.Draft, str.publicationForms.statuses.draft],
            [
                PublicationFormStatus.ReadyToSubmit,
                str.publicationForms.statuses.readyToSubmit,
            ],
            [
                PublicationFormStatus.Submitting,
                str.publicationForms.statuses.submitting,
            ],
            [
                PublicationFormStatus.PublicationFailed,
                str.publicationForms.statuses.publicationFailed,
            ],
        ])(
            "keeps the shared %s label with and without the internal-only option",
            (status, sharedKeyword) => {
                // Act
                const keyword = publicationFormStatusKeyword(status);
                const internalOnlyKeyword = publicationFormStatusKeyword(
                    status,
                    {
                        isInternalOnly: true,
                    },
                );

                // Assert
                expect(keyword).toBe(sharedKeyword);
                expect(internalOnlyKeyword).toBe(sharedKeyword);
            },
        );
    });
});

describe("publicationFormStatusKeyword for a held form", () => {
    describe("success", () => {
        it("reads an internal-only form at Submitted as awaiting its TED companion and keeps the shared label otherwise", () => {
            // Act
            const keyword = publicationFormStatusKeyword(
                PublicationFormStatus.Submitted,
            );
            const internalOnlyKeyword = publicationFormStatusKeyword(
                PublicationFormStatus.Submitted,
                { isInternalOnly: true },
            );

            // Assert
            expect(keyword).toBe(str.publicationForms.statuses.submitted);
            expect(internalOnlyKeyword).toBe(
                str.publicationForms.statuses.awaitingTedPublication,
            );
        });
    });
});
