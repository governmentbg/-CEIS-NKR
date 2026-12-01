import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { eformsProvider } from "../../application/providers/eforms/eforms-provider";
import type { PublicationFormAnswers } from "../../domain/publication-form-answers";
import { TedPublicationFormKey } from "../../domain/ted-form-keys";

const validateMock = vi.fn();

vi.mock("../../infrastructure/eforms/ted-enotice-client", () => ({
    getTedENoticeClient: () => ({ validate: validateMock }),
}));

const providerVersion = "1.14.0";
const unvendoredVersion = "0.0.1";
const checkedAt = new Date("2026-06-15T09:30:00.000Z");

const answers: PublicationFormAnswers = {
    formKey: TedPublicationFormKey.ConcessionNotice,
    providerVersion,
    repeatableInstances: {},
    values: {
        "BT-24-Procedure#0": "Concession de service public",
        "BT-24-Procedure-Language#0": "FRA",
    },
};

function validate(input: PublicationFormAnswers) {
    const validateAnswers = eformsProvider.validate;
    if (!validateAnswers) {
        throw new Error("Expected the eForms provider to validate answers.");
    }
    return validateAnswers(input);
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(checkedAt);
    validateMock.mockReset();
});

afterEach(() => {
    vi.useRealTimers();
});

describe("eformsProvider.validate", () => {
    describe("success", () => {
        it("sends the serialized notice to TED for dynamic validation in Bulgarian", async () => {
            // Arrange
            validateMock.mockResolvedValue({
                status: 200,
                contentType: "application/json",
                body: JSON.stringify({ message: "rejected" }),
            });

            // Act
            await validate(answers);

            // Assert
            expect(validateMock).toHaveBeenCalledWith({
                noticeXml: expect.stringContaining(
                    '<cbc:SubTypeCode listName="notice-subtype">19</cbc:SubTypeCode>',
                ),
                language: "bg",
                validationMode: "DYNAMIC",
            });
        });

        it("reports a CVS error body as a failed report stamped with the check time", async () => {
            // Arrange
            const cvsMessage = "XSD validation failed for the notice";
            validateMock.mockResolvedValue({
                status: 400,
                contentType: "application/json",
                body: JSON.stringify({ message: cvsMessage }),
            });

            // Act
            const report = await validate(answers);

            // Assert
            expect(report).toEqual({
                passed: false,
                issues: [
                    {
                        severity: "error",
                        ruleId: expect.any(String),
                        rawMessage: cvsMessage,
                    },
                ],
                checkedAt: checkedAt.toISOString(),
            });
        });
    });

    describe("failure", () => {
        it("throws when TED answers with neither a CVS error nor an SVRL report", async () => {
            // Arrange
            validateMock.mockResolvedValue({
                status: 502,
                contentType: "text/html",
                body: "<html>bad gateway</html>",
            });

            // Act
            const validating = validate(answers);

            // Assert
            await expect(validating).rejects.toThrow(
                "TED CVS returned a response that is neither an SVRL report nor a known error body.",
            );
        });

        it("throws without contacting TED when the answers pin an SDK version that is not vendored", async () => {
            // Arrange
            const unvendoredAnswers = {
                ...answers,
                providerVersion: unvendoredVersion,
            };

            // Act
            const validating = validate(unvendoredAnswers);

            // Assert
            await expect(validating).rejects.toThrow(
                `eForms serialization model for SDK ${unvendoredVersion} is not vendored.`,
            );
            expect(validateMock).not.toHaveBeenCalled();
        });
    });
});

describe("eformsProvider.compileSchema", () => {
    describe("failure", () => {
        it("rejects a version whose notice type is not vendored", async () => {
            // Arrange
            const compileSchema = eformsProvider.compileSchema;
            if (!compileSchema) {
                throw new Error(
                    "Expected the eForms provider to compile schemas.",
                );
            }

            // Act
            const compiling = compileSchema(
                TedPublicationFormKey.ConcessionNotice,
                unvendoredVersion,
            );

            // Assert
            await expect(compiling).rejects.toThrow(
                `for SDK ${unvendoredVersion} is not vendored.`,
            );
        });
    });
});
