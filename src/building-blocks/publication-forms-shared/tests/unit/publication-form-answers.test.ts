import { describe, expect, it } from "vitest";

import {
    answerKey,
    areAnswersEquivalent,
    isValidAnswerKey,
    type PublicationFormAnswers,
} from "../../domain";
import {
    parsePublicationFormAnswers,
    trimAnswerValues,
} from "../../domain/publication-form-answers";

describe("isValidAnswerKey", () => {
    describe("success", () => {
        it("returns true for a root-instance key", () => {
            // Arrange
            const key = answerKey("BT-27-Procedure");

            // Act
            const result = isValidAnswerKey(key);

            // Assert
            expect(result).toBe(true);
        });

        it("returns true for a nested numeric instance path", () => {
            // Arrange
            const key = answerKey("BT-500-Organization-Company", "0.1");

            // Act
            const result = isValidAnswerKey(key);

            // Assert
            expect(result).toBe(true);
        });

        it("returns true for a node id containing parentheses", () => {
            // Arrange
            const key = answerKey("BT-05(a)-notice");

            // Act
            const result = isValidAnswerKey(key);

            // Assert
            expect(result).toBe(true);
        });

        it("returns false for a key without a separator", () => {
            // Arrange
            const key = "BT-27-Procedure";

            // Act
            const result = isValidAnswerKey(key);

            // Assert
            expect(result).toBe(false);
        });

        it("returns false for a key with an empty node id", () => {
            // Arrange
            const key = "#0";

            // Act
            const result = isValidAnswerKey(key);

            // Assert
            expect(result).toBe(false);
        });

        it("returns false for a key with an empty instance path", () => {
            // Arrange
            const key = "BT-27-Procedure#";

            // Act
            const result = isValidAnswerKey(key);

            // Assert
            expect(result).toBe(false);
        });

        it("returns false for a non-numeric instance path", () => {
            // Arrange
            const key = "BT-27-Procedure#abc";

            // Act
            const result = isValidAnswerKey(key);

            // Assert
            expect(result).toBe(false);
        });

        it("returns false for a key with more than one separator", () => {
            // Arrange
            const key = "BT-27-Procedure#0#1";

            // Act
            const result = isValidAnswerKey(key);

            // Assert
            expect(result).toBe(false);
        });

        it("returns false for a trailing-dot instance path", () => {
            // Arrange
            const key = "BT-27-Procedure#0.";

            // Act
            const result = isValidAnswerKey(key);

            // Assert
            expect(result).toBe(false);
        });
    });
});

describe("parsePublicationFormAnswers", () => {
    describe("success", () => {
        it("returns the snapshot for string and multi-value entries", () => {
            // Arrange
            const snapshot = {
                formKey: "ted:cn-19",
                providerVersion: "1.14.0",
                values: {
                    "BT-21-Procedure#0": "Name",
                    "BT-262-Procedure#0": ["45000000", "50000000"],
                },
                repeatableInstances: { "GR-Lot#0": 2 },
            };

            // Act
            const result = parsePublicationFormAnswers(snapshot);

            // Assert
            expect(result).toEqual(snapshot);
        });

        it("returns the snapshot for empty nested records", () => {
            // Arrange
            const snapshot = {
                formKey: "ted:cn-19",
                providerVersion: "1.14.0",
                values: {},
                repeatableInstances: {},
            };

            // Act
            const result = parsePublicationFormAnswers(snapshot);

            // Assert
            expect(result).toEqual(snapshot);
        });

        it("returns null for a repeatable instance count that is not a number", () => {
            // Arrange
            const snapshot = {
                formKey: "ted:cn-19",
                providerVersion: "1.14.0",
                values: {},
                repeatableInstances: { "GR-Lot#0": "1" },
            };

            // Act
            const result = parsePublicationFormAnswers(snapshot);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for a fractional repeatable instance count", () => {
            // Arrange
            const snapshot = {
                formKey: "ted:cn-19",
                providerVersion: "1.14.0",
                values: {},
                repeatableInstances: { "GR-Lot#0": 1.5 },
            };

            // Act
            const result = parsePublicationFormAnswers(snapshot);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for a negative repeatable instance count", () => {
            // Arrange
            const snapshot = {
                formKey: "ted:cn-19",
                providerVersion: "1.14.0",
                values: {},
                repeatableInstances: { "GR-Lot#0": -1 },
            };

            // Act
            const result = parsePublicationFormAnswers(snapshot);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for an answer value that is neither string nor string array", () => {
            // Arrange
            const snapshot = {
                formKey: "ted:cn-19",
                providerVersion: "1.14.0",
                values: { "BT-21-Procedure#0": 42 },
                repeatableInstances: {},
            };

            // Act
            const result = parsePublicationFormAnswers(snapshot);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for a multi-value entry holding a non-string item", () => {
            // Arrange
            const snapshot = {
                formKey: "ted:cn-19",
                providerVersion: "1.14.0",
                values: { "BT-262-Procedure#0": ["45000000", 50000000] },
                repeatableInstances: {},
            };

            // Act
            const result = parsePublicationFormAnswers(snapshot);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for an array in place of the values record", () => {
            // Arrange
            const snapshot = {
                formKey: "ted:cn-19",
                providerVersion: "1.14.0",
                values: [],
                repeatableInstances: {},
            };

            // Act
            const result = parsePublicationFormAnswers(snapshot);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for a missing form key", () => {
            // Arrange
            const snapshot = {
                formKey: "",
                providerVersion: "1.14.0",
                values: {},
                repeatableInstances: {},
            };

            // Act
            const result = parsePublicationFormAnswers(snapshot);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for a non-object snapshot", () => {
            // Arrange
            const snapshot = "not-a-snapshot";

            // Act
            const result = parsePublicationFormAnswers(snapshot);

            // Assert
            expect(result).toBeNull();
        });
    });
});

function answersWith(
    values: PublicationFormAnswers["values"],
    repeatableInstances: Record<string, number> = {},
): PublicationFormAnswers {
    return {
        formKey: "ted:cn-19",
        providerVersion: "1.14.0",
        values,
        repeatableInstances,
    };
}

describe("areAnswersEquivalent", () => {
    describe("success", () => {
        it("returns true for the same content regardless of key order", () => {
            // Arrange
            const left = answersWith({
                "BT-21-Procedure#0": "Name",
                "BT-262-Procedure#0": ["45000000", "50000000"],
            });
            const right = answersWith({
                "BT-262-Procedure#0": ["45000000", "50000000"],
                "BT-21-Procedure#0": "Name",
            });

            // Act
            const result = areAnswersEquivalent(left, right);

            // Assert
            expect(result).toBe(true);
        });

        it("returns false for a differing value", () => {
            // Arrange
            const left = answersWith({ "BT-21-Procedure#0": "Name" });
            const right = answersWith({ "BT-21-Procedure#0": "Renamed" });

            // Act
            const result = areAnswersEquivalent(left, right);

            // Assert
            expect(result).toBe(false);
        });

        it("returns false for a differing multi-value entry", () => {
            // Arrange
            const left = answersWith({ "BT-262-Procedure#0": ["45000000"] });
            const right = answersWith({
                "BT-262-Procedure#0": ["45000000", "50000000"],
            });

            // Act
            const result = areAnswersEquivalent(left, right);

            // Assert
            expect(result).toBe(false);
        });

        it("returns false when one side holds an extra key", () => {
            // Arrange
            const left = answersWith({ "BT-21-Procedure#0": "Name" });
            const right = answersWith({
                "BT-21-Procedure#0": "Name",
                "BT-24-Procedure#0": "Description",
            });

            // Act
            const result = areAnswersEquivalent(left, right);

            // Assert
            expect(result).toBe(false);
        });

        it("returns false for a differing repeatable instance count", () => {
            // Arrange
            const left = answersWith(
                { "BT-21-Procedure#0": "Name" },
                { "GR-Organisations#0": 1 },
            );
            const right = answersWith(
                { "BT-21-Procedure#0": "Name" },
                { "GR-Organisations#0": 2 },
            );

            // Act
            const result = areAnswersEquivalent(left, right);

            // Assert
            expect(result).toBe(false);
        });
    });
});

describe("trimAnswerValues", () => {
    describe("success", () => {
        it("trims leading and trailing whitespace from single and multi-value entries", () => {
            // Arrange
            const value = " EU FEDE ";
            const trimmedValue = "EU FEDE";
            const multiValue = [" 45000000", "50000000 "];
            const trimmedMultiValue = ["45000000", "50000000"];
            const repeatableInstances = { "GR-Organisations#0": 1 };
            const answers = answersWith(
                {
                    "BT-5011-Contract#0": value,
                    "BT-262-Procedure#0": multiValue,
                },
                repeatableInstances,
            );

            // Act
            const result = trimAnswerValues(answers);

            // Assert
            expect(result.values).toEqual({
                "BT-5011-Contract#0": trimmedValue,
                "BT-262-Procedure#0": trimmedMultiValue,
            });
            expect(result.formKey).toBe(answers.formKey);
            expect(result.providerVersion).toBe(answers.providerVersion);
            expect(result.repeatableInstances).toEqual(repeatableInstances);
        });

        it("keeps inner whitespace and line breaks", () => {
            // Arrange
            const value = "EU  FEDE\nsecond line";
            const answers = answersWith({ "BT-6110-Contract#0": value });

            // Act
            const result = trimAnswerValues(answers);

            // Assert
            expect(result.values["BT-6110-Contract#0"]).toBe(value);
        });
    });
});
