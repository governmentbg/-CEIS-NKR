import { afterEach, describe, expect, it } from "vitest";
import {
    getBooleanEnvironmentValue,
    getOptionalEnvironmentValue,
    getPositiveIntegerEnvironmentValue,
    getRequiredBooleanEnvironmentValue,
    getRequiredEnvironmentValue,
    getRequiredPositiveIntegerEnvironmentValue,
} from "../../environment";
import { EnvironmentConfigurationError } from "../../environment-configuration-error";
import { environmentVariableNames } from "../../environment-variable-names";

const stringVariable = environmentVariableNames.appName;
const booleanVariable = environmentVariableNames.blobStorageForcePathStyle;
const positiveIntegerVariable =
    environmentVariableNames.newsArticleDocumentCleanupGraceHours;

const originalValues = {
    [stringVariable]: process.env[stringVariable],
    [booleanVariable]: process.env[booleanVariable],
    [positiveIntegerVariable]: process.env[positiveIntegerVariable],
};

function setEnvironmentValue(name: string, value: string | undefined): void {
    if (value === undefined) {
        delete process.env[name];
        return;
    }

    process.env[name] = value;
}

afterEach(() => {
    for (const [name, value] of Object.entries(originalValues)) {
        setEnvironmentValue(name, value);
    }
});

describe("getOptionalEnvironmentValue", () => {
    describe("success", () => {
        it("returns the trimmed value of a configured variable", () => {
            // Arrange
            setEnvironmentValue(stringVariable, "  Registry  ");

            // Act
            const value = getOptionalEnvironmentValue(stringVariable);

            // Assert
            expect(value).toBe("Registry");
        });

        it("returns undefined for a blank variable", () => {
            // Arrange
            setEnvironmentValue(stringVariable, "   ");

            // Act
            const value = getOptionalEnvironmentValue(stringVariable);

            // Assert
            expect(value).toBeUndefined();
        });

        it("returns undefined for a missing variable", () => {
            // Arrange
            setEnvironmentValue(stringVariable, undefined);

            // Act
            const value = getOptionalEnvironmentValue(stringVariable);

            // Assert
            expect(value).toBeUndefined();
        });
    });
});

describe("getRequiredEnvironmentValue", () => {
    describe("success", () => {
        it("returns the configured value", () => {
            // Arrange
            setEnvironmentValue(stringVariable, "Registry");

            // Act
            const value = getRequiredEnvironmentValue(stringVariable);

            // Assert
            expect(value).toBe("Registry");
        });
    });

    describe("failure", () => {
        it("throws a configuration error naming a missing variable", () => {
            // Arrange
            setEnvironmentValue(stringVariable, "");

            // Act
            const read = () => getRequiredEnvironmentValue(stringVariable);

            // Assert
            expect(read).toThrow(EnvironmentConfigurationError);
            expect(read).toThrow(`${stringVariable} must be configured.`);
        });
    });
});

describe("getBooleanEnvironmentValue", () => {
    describe("success", () => {
        it("returns undefined when the variable is not configured", () => {
            // Arrange
            setEnvironmentValue(booleanVariable, undefined);

            // Act
            const value = getBooleanEnvironmentValue(booleanVariable);

            // Assert
            expect(value).toBeUndefined();
        });

        it("reads true regardless of letter case", () => {
            // Arrange
            setEnvironmentValue(booleanVariable, "TRUE");

            // Act
            const value = getBooleanEnvironmentValue(booleanVariable);

            // Assert
            expect(value).toBe(true);
        });

        it("reads false regardless of letter case", () => {
            // Arrange
            setEnvironmentValue(booleanVariable, "False");

            // Act
            const value = getBooleanEnvironmentValue(booleanVariable);

            // Assert
            expect(value).toBe(false);
        });
    });

    describe("failure", () => {
        it("throws naming the variable and the rejected value for a non-boolean", () => {
            // Arrange
            setEnvironmentValue(booleanVariable, "yes");

            // Act
            const read = () => getBooleanEnvironmentValue(booleanVariable);

            // Assert
            expect(read).toThrow(
                `Expected boolean value for ${booleanVariable}, received "yes".`,
            );
        });
    });
});

describe("getRequiredBooleanEnvironmentValue", () => {
    describe("success", () => {
        it("returns the configured boolean", () => {
            // Arrange
            setEnvironmentValue(booleanVariable, "true");

            // Act
            const value = getRequiredBooleanEnvironmentValue(booleanVariable);

            // Assert
            expect(value).toBe(true);
        });
    });

    describe("failure", () => {
        it("throws a configuration error when the variable is missing", () => {
            // Arrange
            setEnvironmentValue(booleanVariable, undefined);

            // Act
            const read = () =>
                getRequiredBooleanEnvironmentValue(booleanVariable);

            // Assert
            expect(read).toThrow(EnvironmentConfigurationError);
            expect(read).toThrow(`${booleanVariable} must be configured.`);
        });
    });
});

describe("getPositiveIntegerEnvironmentValue", () => {
    describe("success", () => {
        it("returns undefined when the variable is not configured", () => {
            // Arrange
            setEnvironmentValue(positiveIntegerVariable, undefined);

            // Act
            const value = getPositiveIntegerEnvironmentValue(
                positiveIntegerVariable,
            );

            // Assert
            expect(value).toBeUndefined();
        });

        it("returns the configured positive integer", () => {
            // Arrange
            setEnvironmentValue(positiveIntegerVariable, "12");

            // Act
            const value = getPositiveIntegerEnvironmentValue(
                positiveIntegerVariable,
            );

            // Assert
            expect(value).toBe(12);
        });
    });

    describe("failure", () => {
        it.each(["0", "not-a-number"])(
            "throws naming the variable for the non-positive or non-numeric value %s",
            (rawValue) => {
                // Arrange
                setEnvironmentValue(positiveIntegerVariable, rawValue);

                // Act
                const read = () =>
                    getPositiveIntegerEnvironmentValue(positiveIntegerVariable);

                // Assert
                expect(read).toThrow(
                    `Expected positive integer value for ${positiveIntegerVariable}, received "${rawValue}".`,
                );
            },
        );
    });
});

describe("getRequiredPositiveIntegerEnvironmentValue", () => {
    describe("success", () => {
        it("returns the configured positive integer", () => {
            // Arrange
            setEnvironmentValue(positiveIntegerVariable, "3");

            // Act
            const value = getRequiredPositiveIntegerEnvironmentValue(
                positiveIntegerVariable,
            );

            // Assert
            expect(value).toBe(3);
        });
    });

    describe("failure", () => {
        it("throws a configuration error when the variable is missing", () => {
            // Arrange
            setEnvironmentValue(positiveIntegerVariable, undefined);

            // Act
            const read = () =>
                getRequiredPositiveIntegerEnvironmentValue(
                    positiveIntegerVariable,
                );

            // Assert
            expect(read).toThrow(EnvironmentConfigurationError);
            expect(read).toThrow(
                `${positiveIntegerVariable} must be configured.`,
            );
        });
    });
});
