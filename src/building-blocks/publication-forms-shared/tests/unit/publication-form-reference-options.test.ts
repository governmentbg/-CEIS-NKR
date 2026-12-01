import { describe, expect, it } from "vitest";

import {
    buildReferenceOptions,
    type PublicationFormAnswers,
    type PublicationFormReferenceSource,
} from "../../domain";
import { TedPublicationFormKey } from "../../domain/ted-form-keys";

const orgSources: readonly PublicationFormReferenceSource[] = [
    {
        scheme: "ORG",
        identifierNodeId: "OPT-200-Organization-Company",
        labelNodeId: "BT-500-Organization-Company",
    },
];

function answersWith(
    values: PublicationFormAnswers["values"],
): PublicationFormAnswers {
    return {
        formKey: TedPublicationFormKey.ConcessionNotice,
        providerVersion: "1.14.0",
        values,
        repeatableInstances: {},
    };
}

describe("buildReferenceOptions", () => {
    describe("success", () => {
        it("offers each entered organisation as a scheme-derived option labelled by its name", () => {
            // Arrange
            const answers = answersWith({
                "BT-500-Organization-Company#0.0": "Acme Municipality",
                "BT-500-Organization-Company#0.1": "Coastal Authority",
            });

            // Act
            const options = buildReferenceOptions(orgSources, answers);

            // Assert
            expect(options).toEqual([
                {
                    value: "ORG-0001",
                    label: { en: "Acme Municipality", bg: "Acme Municipality" },
                },
                {
                    value: "ORG-0002",
                    label: { en: "Coastal Authority", bg: "Coastal Authority" },
                },
            ]);
        });

        it("labels an organisation by its derived id when it has no name", () => {
            // Arrange: discovered via the identifier field, with no caption.
            const answers = answersWith({
                "OPT-200-Organization-Company#0.0": "ORG-0001",
            });

            // Act
            const options = buildReferenceOptions(orgSources, answers);

            // Assert
            expect(options).toEqual([
                {
                    value: "ORG-0001",
                    label: { en: "ORG-0001", bg: "ORG-0001" },
                },
            ]);
        });

        // The row's stored identifier is what the serializer writes, so it is
        // what the dropdown has to offer: deriving from the row index would name
        // a different organisation once an earlier row had been removed.
        it("offers a row's stored identifier rather than one derived from its index", () => {
            // Arrange
            const answers = answersWith({
                "OPT-200-Organization-Company#0.0": "ORG-0003",
                "BT-500-Organization-Company#0.0": "Winner Ltd",
            });

            // Act
            const options = buildReferenceOptions(orgSources, answers);

            // Assert
            expect(options).toEqual([
                {
                    value: "ORG-0003",
                    label: { en: "Winner Ltd", bg: "Winner Ltd" },
                },
            ]);
        });

        it("ignores blank field values when discovering organisations", () => {
            // Arrange
            const answers = answersWith({
                "BT-500-Organization-Company#0.0": "   ",
                "OPT-200-Organization-Company#0.1": "ORG-0002",
            });

            // Act
            const options = buildReferenceOptions(orgSources, answers);

            // Assert
            expect(options).toEqual([
                {
                    value: "ORG-0002",
                    label: { en: "ORG-0002", bg: "ORG-0002" },
                },
            ]);
        });

        it("ignores array-valued answers that are empty or belong to other fields", () => {
            // Arrange
            const answers = answersWith({
                "BT-21-Procedure#0": ["Lot 1", "Lot 2"],
                "BT-22-Procedure#0": [],
                "OPT-200-Organization-Company#0.0": "ORG-0001",
            });

            // Act
            const options = buildReferenceOptions(orgSources, answers);

            // Assert
            expect(options).toEqual([
                {
                    value: "ORG-0001",
                    label: { en: "ORG-0001", bg: "ORG-0001" },
                },
            ]);
        });

        it("derives the first sequence number for an instance path without a numeric index", () => {
            // Arrange
            const answers = answersWith({
                "BT-500-Organization-Company#row": "Winner Ltd",
                "OPT-200-Organization-Company#row": "  ",
            });

            // Act
            const options = buildReferenceOptions(orgSources, answers);

            // Assert
            expect(options).toEqual([
                {
                    value: "ORG-0001",
                    label: { en: "Winner Ltd", bg: "Winner Ltd" },
                },
            ]);
        });

        it("offers a shared identifier once when two rows store the same value", () => {
            // Arrange
            const answers = answersWith({
                "OPT-200-Organization-Company#0.0": "ORG-0001",
                "OPT-200-Organization-Company#0.1": "ORG-0001",
            });

            // Act
            const options = buildReferenceOptions(orgSources, answers);

            // Assert
            expect(options).toEqual([
                {
                    value: "ORG-0001",
                    label: { en: "ORG-0001", bg: "ORG-0001" },
                },
            ]);
        });

        it("labels an option by its identifier when the source defines no label field", () => {
            // Arrange
            const identifierOnlySources: readonly PublicationFormReferenceSource[] =
                [
                    {
                        scheme: "ORG",
                        identifierNodeId: "OPT-200-Organization-Company",
                    },
                ];
            const answers = answersWith({
                "OPT-200-Organization-Company#0.0": "ORG-0001",
            });

            // Act
            const options = buildReferenceOptions(
                identifierOnlySources,
                answers,
            );

            // Assert
            expect(options).toEqual([
                {
                    value: "ORG-0001",
                    label: { en: "ORG-0001", bg: "ORG-0001" },
                },
            ]);
        });

        it("returns no options when no organisations have been entered", () => {
            // Arrange
            const answers = answersWith({
                "BT-21-Procedure#0": "Some procedure title",
            });

            // Act
            const options = buildReferenceOptions(orgSources, answers);

            // Assert
            expect(options).toEqual([]);
        });
    });
});
