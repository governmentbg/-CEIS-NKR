import { describe, expect, it } from "vitest";
import { str } from "@/building-blocks/application/localization-client";
import { failureKind, type ResultError } from "@/building-blocks/domain/result";
import {
    type PublicationFormAnswerKey,
    type PublicationFormAnswers,
    type PublicationFormNode,
    type PublicationFormSchema,
    TedPublicationFormKey,
} from "@/building-blocks/publication-forms-shared/domain";
import { mergePatternValidation } from "../../use-client-validation";

const urlNodeId = "BT-508-Procedure-Buyer";
const unitNodeId = "BT-541-Unit";
const urlPattern =
    '((^(http|HTTP|https|HTTPS|ftp|FTP|ftps|FTPS|sftp|SFTP)://)|(^(w|W){3}(\\d)?\\.))[\\w\\?!\\./:;,\\-_=#+*%@"\\(\\)&]+';

function urlNode(): PublicationFormNode {
    return {
        id: urlNodeId,
        fieldType: "url",
        label: "Buyer profile",
        repeatable: false,
        readOnly: false,
        constraints: { pattern: urlPattern },
    };
}

function measuredNode(): PublicationFormNode {
    return {
        id: "measured",
        fieldType: "text",
        label: "Measured value",
        repeatable: false,
        readOnly: false,
        constraints: {},
        unit: { nodeId: unitNodeId },
    } as PublicationFormNode;
}

function schemaWith(node: PublicationFormNode): PublicationFormSchema {
    return {
        formKey: TedPublicationFormKey.ConcessionNotice,
        providerVersion: "1.14.0",
        sections: [],
        nodes: { [node.id]: node },
    };
}

function answersWith(
    values: PublicationFormAnswers["values"],
): PublicationFormAnswers {
    return {
        formKey: TedPublicationFormKey.ConcessionNotice,
        providerVersion: "1.14.0",
        repeatableInstances: {},
        values,
    };
}

describe("mergePatternValidation", () => {
    describe("success", () => {
        it("returns the server error unchanged when every value matches its pattern", () => {
            // Arrange
            const schema = schemaWith(urlNode());
            const answers = answersWith({
                [`${urlNodeId}#0`]: "https://example.com/buyer",
            });

            // Act
            const merged = mergePatternValidation(schema, answers, null);

            // Assert
            expect(merged).toBeNull();
        });

        it("ignores an empty value", () => {
            // Arrange
            const schema = schemaWith(urlNode());
            const answers = answersWith({ [`${urlNodeId}#0`]: "" });

            // Act
            const merged = mergePatternValidation(schema, answers, null);

            // Assert
            expect(merged).toBeNull();
        });

        it("flags a value that does not match the pattern with the invalid-url keyword", () => {
            // Arrange
            const schema = schemaWith(urlNode());
            const badValue = "wqwwww";
            const answers = answersWith({ [`${urlNodeId}#0`]: badValue });

            // Act
            const merged = mergePatternValidation(schema, answers, null);

            // Assert
            expect(merged?.issues).toEqual([
                {
                    path: [`${urlNodeId}#0`],
                    messageKeyword: str.core.validation.invalidUrl,
                },
            ]);
        });

        it("keeps server issues and appends fresh client issues for other fields", () => {
            // Arrange
            const schema = schemaWith(urlNode());
            const answers = answersWith({ [`${urlNodeId}#0`]: "wqwwww" });
            const serverError: ResultError = {
                kind: failureKind.validation,
                messageKeyword: str.core.validation.invalid,
                issues: [
                    {
                        path: ["OTHER-FIELD#0"],
                        messageKeyword: str.core.validation.invalidNumber,
                    },
                ],
            };

            // Act
            const merged = mergePatternValidation(schema, answers, serverError);

            // Assert
            expect(merged?.issues).toEqual([
                {
                    path: ["OTHER-FIELD#0"],
                    messageKeyword: str.core.validation.invalidNumber,
                },
                {
                    path: [`${urlNodeId}#0`],
                    messageKeyword: str.core.validation.invalidUrl,
                },
            ]);
        });

        it("does not duplicate a field the server already flagged", () => {
            // Arrange
            const schema = schemaWith(urlNode());
            const answers = answersWith({ [`${urlNodeId}#0`]: "wqwwww" });
            const serverError: ResultError = {
                kind: failureKind.validation,
                messageKeyword: str.core.validation.invalid,
                issues: [
                    {
                        path: [`${urlNodeId}#0`],
                        messageKeyword: str.core.validation.invalidUrl,
                    },
                ],
            };

            // Act
            const merged = mergePatternValidation(schema, answers, serverError);

            // Assert
            expect(merged?.issues).toHaveLength(1);
        });

        it("flags a non-url field with the generic invalid-value keyword", () => {
            // Arrange
            const idNodeId = "BT-125(i)-Lot";
            const idNode: PublicationFormNode = {
                id: idNodeId,
                fieldType: "text",
                label: "Previous notice identifier",
                repeatable: false,
                readOnly: false,
                constraints: { pattern: "^\\d+$" },
            };
            const schema = schemaWith(idNode);
            const answers = answersWith({ [`${idNodeId}#0`]: "not-a-number" });

            // Act
            const merged = mergePatternValidation(schema, answers, null);

            // Assert
            expect(merged?.issues).toEqual([
                {
                    path: [`${idNodeId}#0`],
                    messageKeyword: str.core.validation.invalidValue,
                },
            ]);
        });

        it("does not pattern-check a date field whose stored value omits the wire timezone", () => {
            // Arrange
            const dateNodeId = "BT-536-Lot";
            const dateNode: PublicationFormNode = {
                id: dateNodeId,
                fieldType: "date",
                label: "Start date",
                repeatable: false,
                readOnly: false,
                constraints: {
                    pattern: "^\\d{4}-\\d{2}-\\d{2}(Z|[-+]\\d{2}:\\d{2})$",
                },
            };
            const schema = schemaWith(dateNode);
            const answers = answersWith({ [`${dateNodeId}#0`]: "2026-08-22" });

            // Act
            const merged = mergePatternValidation(schema, answers, null);

            // Assert
            expect(merged).toBeNull();
        });

        it("treats a value that cannot be compiled as no client check", () => {
            // Arrange
            const node: PublicationFormNode = {
                ...urlNode(),
                constraints: { pattern: "(" },
            };
            const schema = schemaWith(node);
            const answers = answersWith({ [`${urlNodeId}#0`]: "anything" });

            // Act
            const merged = mergePatternValidation(schema, answers, null);

            // Assert
            expect(merged).toBeNull();
        });

        it("checks the first value of a multi-valued field", () => {
            // Arrange
            const schema = schemaWith(urlNode());
            const answers = answersWith({
                [`${urlNodeId}#0`]: ["not a url", "https://example.test"],
            });

            // Act
            const merged = mergePatternValidation(schema, answers, null);

            // Assert
            expect(merged?.issues).toEqual([
                {
                    path: [`${urlNodeId}#0`],
                    messageKeyword: str.core.validation.invalidUrl,
                },
            ]);
        });

        it("treats an empty multi-valued field as unanswered", () => {
            // Arrange
            const schema = schemaWith(urlNode());
            const answers = answersWith({ [`${urlNodeId}#0`]: [] });

            // Act
            const merged = mergePatternValidation(schema, answers, null);

            // Assert
            expect(merged).toBeNull();
        });

        it("ignores answer entries whose key is not a valid answer key", () => {
            // Arrange
            const schema = schemaWith(urlNode());
            const invalidAnswerKey =
                "not a valid key" as string as PublicationFormAnswerKey;
            const answers = answersWith({ [invalidAnswerKey]: "not a url" });

            // Act
            const merged = mergePatternValidation(schema, answers, null);

            // Assert
            expect(merged).toBeNull();
        });

        it("keeps the server error's resource on the merged error", () => {
            // Arrange
            const schema = schemaWith(urlNode());
            const answers = answersWith({ [`${urlNodeId}#0`]: "not a url" });
            const serverError: ResultError = {
                kind: failureKind.validation,
                messageKeyword: "server.invalid",
                issues: [],
                resource: "publicationForm",
            };

            // Act
            const merged = mergePatternValidation(schema, answers, serverError);

            // Assert
            expect(merged?.resource).toBe("publicationForm");
            expect(merged?.messageKeyword).toBe("server.invalid");
        });

        it("requires the unit of a measured value to be answered for the same instance", () => {
            // Arrange
            const schema = schemaWith(measuredNode());
            const answers = answersWith({ "measured#0": "12" });

            // Act
            const merged = mergePatternValidation(schema, answers, null);

            // Assert
            expect(merged?.issues).toEqual([
                {
                    path: ["measured#0"],
                    messageKeyword: str.core.validation.required,
                },
            ]);
        });

        it("accepts a measured value whose unit is answered for the same instance", () => {
            // Arrange
            const schema = schemaWith(measuredNode());
            const answers = answersWith({
                "measured#0": "12",
                [`${unitNodeId}#0`]: "KGM",
            });

            // Act
            const merged = mergePatternValidation(schema, answers, null);

            // Assert
            expect(merged).toBeNull();
        });
    });
});
