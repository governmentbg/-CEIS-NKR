import { describe, expect, it } from "vitest";

import type { Keyword } from "../../../application/localization/keywords";
import type { Translator } from "../../../application/localization/translator-core";
import { resolveAnswerText } from "../../domain/publication-form-answer-text";
import type { PublicationFormAnswers } from "../../domain/publication-form-answers";
import type { PublicationFormNode } from "../../domain/publication-form-schema";

const formKey = "bg:test-form";
const providerVersion = "v1";
const instancePath = "0";

const translate: Translator = (key) => key;

function nodeOf(
    id: string,
    fieldType: PublicationFormNode["fieldType"],
): PublicationFormNode {
    return {
        id,
        fieldType,
        label: `label_${id}` as Keyword,
        repeatable: false,
        readOnly: false,
    };
}

function answersOf(
    values: PublicationFormAnswers["values"],
): PublicationFormAnswers {
    return { formKey, providerVersion, values, repeatableInstances: {} };
}

describe("resolveAnswerText", () => {
    describe("success", () => {
        it("formats a date answer as dd.MM.yyyy", () => {
            // Arrange
            const node = nodeOf("deadlineDate", "date");
            const answers = answersOf({ "deadlineDate#0": "2026-08-18" });

            // Act
            const result = resolveAnswerText(
                node,
                instancePath,
                answers,
                "bg",
                translate,
            );

            // Assert
            expect(result).toBe("18.08.2026");
        });

        it("strips the timezone offset from an app-stamped date answer", () => {
            // Arrange
            const node = nodeOf("issueDate", "date");
            const answers = answersOf({ "issueDate#0": "2026-08-11+03:00" });

            // Act
            const result = resolveAnswerText(
                node,
                instancePath,
                answers,
                "bg",
                translate,
            );

            // Assert
            expect(result).toBe("11.08.2026");
        });

        it("formats a time answer in the 24-hour form without zero seconds", () => {
            // Arrange
            const node = nodeOf("deadlineTime", "time");
            const answers = answersOf({ "deadlineTime#0": "00:00:00" });

            // Act
            const result = resolveAnswerText(
                node,
                instancePath,
                answers,
                "bg",
                translate,
            );

            // Assert
            expect(result).toBe("00:00");
        });

        it("keeps the non-zero seconds of a time answer", () => {
            // Arrange
            const node = nodeOf("deadlineTime", "time");
            const answers = answersOf({ "deadlineTime#0": "17:30:45" });

            // Act
            const result = resolveAnswerText(
                node,
                instancePath,
                answers,
                "bg",
                translate,
            );

            // Assert
            expect(result).toBe("17:30:45");
        });

        it("prints a number answer with the reader's locale separator", () => {
            // Arrange
            const node = nodeOf("weight", "number");
            const answers = answersOf({ "weight#0": "1234.56" });

            // Act
            const result = resolveAnswerText(
                node,
                instancePath,
                answers,
                "bg",
                translate,
            );

            // Assert
            expect(result).toBe("1234,56");
        });

        it("reformats a number answer stored with a comma for the en locale", () => {
            // Arrange
            const node = nodeOf("weight", "number");
            const answers = answersOf({ "weight#0": "1234,56" });

            // Act
            const result = resolveAnswerText(
                node,
                instancePath,
                answers,
                "en",
                translate,
            );

            // Assert
            expect(result).toBe("1234.56");
        });

        it("prints a number answer that is not a number as typed", () => {
            // Arrange
            const node = nodeOf("weight", "number");
            const answers = answersOf({ "weight#0": "not-a-number" });

            // Act
            const result = resolveAnswerText(
                node,
                instancePath,
                answers,
                "bg",
                translate,
            );

            // Assert
            expect(result).toBe("not-a-number");
        });

        it("prints an amount without its currency when the currency is not answered", () => {
            // Arrange
            const node: PublicationFormNode = {
                ...nodeOf("price", "amount"),
                currency: {
                    nodeId: "priceCurrency",
                    options: [
                        {
                            value: "EUR",
                            label: { bg: "евро", en: "euro" },
                        },
                    ],
                },
            };
            const answers = answersOf({ "price#0": "1500" });

            // Act
            const result = resolveAnswerText(
                node,
                instancePath,
                answers,
                "bg",
                translate,
            );

            // Assert
            expect(result).toBe("1500");
        });

        it("appends the localized label of the companion currency to a select answer", () => {
            // Arrange
            const node: PublicationFormNode = {
                ...nodeOf("price", "select"),
                options: [{ value: "1", label: { bg: "Първа", en: "First" } }],
                currency: {
                    nodeId: "priceCurrency",
                    options: [
                        {
                            value: "EUR",
                            label: { bg: "евро", en: "euro" },
                        },
                    ],
                },
            };
            const answers = answersOf({
                "price#0": "1",
                "priceCurrency#0": "EUR",
            });

            // Act
            const result = resolveAnswerText(
                node,
                instancePath,
                answers,
                "bg",
                translate,
            );

            // Assert
            expect(result).toBe("Първа евро");
        });

        it("prints the label of a print-only option", () => {
            // Arrange
            const legacyLabel = "Концесия за ползване";
            const node: PublicationFormNode = {
                ...nodeOf("subject", "radio"),
                options: [
                    {
                        value: "legacyUse",
                        label: { bg: legacyLabel, en: "Use concession" },
                        printOnly: true,
                    },
                ],
            };
            const answers = answersOf({ "subject#0": "legacyUse" });

            // Act
            const result = resolveAnswerText(
                node,
                instancePath,
                answers,
                "bg",
                translate,
            );

            // Assert
            expect(result).toBe(legacyLabel);
        });

        it("prints the raw code of a nomenclature answer the nomenclature does not list", () => {
            // Arrange
            const node: PublicationFormNode = {
                ...nodeOf("country", "select"),
                nomenclature: { source: "country" },
            };
            const answers = answersOf({ "country#0": "ZZZ" });

            // Act
            const result = resolveAnswerText(
                node,
                instancePath,
                answers,
                "bg",
                translate,
            );

            // Assert
            expect(result).toBe("ZZZ");
        });

        it("resolves a cascading nomenclature answer against the cascade parent's answer", () => {
            // Arrange
            const node: PublicationFormNode = {
                ...nodeOf("municipality", "select"),
                nomenclature: {
                    source: "municipality",
                    cascadeFromNodeId: "district",
                },
            };
            const answers = answersOf({
                "municipality#0": "MUN-UNKNOWN",
                "district#0": "DIS-UNKNOWN",
            });

            // Act
            const result = resolveAnswerText(
                node,
                instancePath,
                answers,
                "bg",
                translate,
            );

            // Assert
            expect(result).toBe("MUN-UNKNOWN");
        });

        it("prints a reference answer with the label of the referenced row", () => {
            // Arrange
            const node: PublicationFormNode = {
                ...nodeOf("concedent", "select"),
                referenceOptions: [
                    {
                        scheme: "ORG",
                        identifierNodeId: "orgId",
                        labelNodeId: "orgName",
                    },
                ],
            };
            const answers = answersOf({
                "concedent#0": "ORG-0001",
                "orgId#0": "ORG-0001",
                "orgName#0": "Община Бургас",
            });

            // Act
            const result = resolveAnswerText(
                node,
                instancePath,
                answers,
                "bg",
                translate,
            );

            // Assert
            expect(result).toBe("Община Бургас");
        });
    });
});
