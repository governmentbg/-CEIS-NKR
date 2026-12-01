import { describe, expect, it } from "vitest";

import { bgProvider } from "../../application/providers/bg/bg-provider";
import {
    answerKey,
    BgPublicationFormKey,
    type ConcedentOrganizationSeedData,
    type PublicationFormAnswers,
    type PublicationFormSeed,
} from "../../domain";

const unknownFormKey = "bg:unknown-form";

describe("bgProvider", () => {
    describe("success", () => {
        it("returns empty initial answers for a form key without a seed", () => {
            // Arrange
            const seed = {} as PublicationFormSeed;

            // Act
            const answers = bgProvider.buildInitialAnswers?.(
                unknownFormKey,
                seed,
            );

            // Assert
            expect(answers).toEqual({ values: {}, repeatableInstances: {} });
        });

        it("returns no concedent organization values for a form key without a seed", () => {
            // Arrange
            const organization = {} as ConcedentOrganizationSeedData;

            // Act
            const values = bgProvider.buildConcedentOrganizationValues?.(
                unknownFormKey,
                organization,
            );

            // Assert
            expect(values).toEqual({});
        });

        it("clears an answer left behind a closed gate of the form's own definition", () => {
            // Arrange
            const redactedDocumentationKey = answerKey(
                "concessionDocumentationAccess.redactedDocumentation",
            );
            const answers: PublicationFormAnswers = {
                formKey: BgPublicationFormKey.ProcedureOpeningNotice,
                providerVersion: "v1",
                values: {
                    [redactedDocumentationKey]: "true",
                    [answerKey(
                        "concessionDocumentationAccess.additionalUrlSelected",
                    )]: "true",
                },
                repeatableInstances: {},
            };

            // Act
            const visible = bgProvider.clearHiddenAnswers?.(answers);

            // Assert
            expect(visible?.values).toEqual({
                [redactedDocumentationKey]: "true",
            });
        });
    });
});
