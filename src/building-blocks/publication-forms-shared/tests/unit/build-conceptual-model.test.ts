import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EformsSerializationModel } from "../../application/providers/eforms/sdk/load-serialization-model";
import type { EformsPresetField } from "../../application/providers/eforms/serialization/build-conceptual-model";
import { buildConceptualModel } from "../../application/providers/eforms/serialization/build-conceptual-model";
import type { PublicationFormAnswers } from "../../domain/publication-form-answers";
import { TedPublicationFormKey } from "../../domain/ted-form-keys";

const model: EformsSerializationModel = {
    nodes: {},
    fields: {
        "BT-TEST-Amount": {
            parentNodeId: "ND-Root",
            xpathRelative: "cbc:TestAmount",
            xsdSequenceOrder: [{ "cbc:TestAmount": 1 }],
            type: "amount",
        },
    },
};

const summerNow = new Date("2026-07-15T10:00:00.000Z");
const summerOffset = "+03:00";
const winterOffset = "+02:00";

function answersWithAmount(rawAmount: string): PublicationFormAnswers {
    return {
        formKey: TedPublicationFormKey.ConcessionNotice,
        providerVersion: "1.14.0",
        repeatableInstances: {},
        values: {
            "BT-TEST-Amount#0": rawAmount,
        },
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

function childTexts(
    root: ReturnType<typeof buildConceptualModel>,
): (string | undefined)[] {
    return root.children.map((child) => child.text);
}

function findChild(
    root: ReturnType<typeof buildConceptualModel>,
    tag: string,
): ReturnType<typeof buildConceptualModel>["children"][number] | undefined {
    return root.children.find((child) => child.tag === tag);
}

describe("buildConceptualModel", () => {
    describe("success", () => {
        it("serializes a comma-typed amount answer as a period-decimal XML literal", () => {
            // Arrange
            const answers = answersWithAmount("1234,56");

            // Act
            const root = buildConceptualModel(answers, model);

            // Assert
            expect(root.children[0]?.text).toBe("1234.56");
        });

        it("leaves a period-typed amount answer unchanged", () => {
            // Arrange
            const answers = answersWithAmount("1234.56");

            // Act
            const root = buildConceptualModel(answers, model);

            // Assert
            expect(root.children[0]?.text).toBe("1234.56");
        });

        it("serializes a small decimal answer without scientific notation", () => {
            // Arrange
            const answers = answersWithAmount("0.0000001");

            // Act
            const root = buildConceptualModel(answers, model);

            // Assert
            expect(root.children[0]?.text).toBe("0.0000001");
        });

        it("leaves an amount that is not a number exactly as answered", () => {
            // Arrange
            const answers = answersWithAmount("not-a-number");

            // Act
            const root = buildConceptualModel(answers, model);

            // Assert
            expect(root.children[0]?.text).toBe("not-a-number");
        });

        it("emits one element per non-empty value of a multi-valued answer", () => {
            // Arrange
            const answers = answersWith({
                "BT-TEST-Amount#0": ["1,5", "   ", "2"],
            });

            // Act
            const root = buildConceptualModel(answers, model);

            // Assert
            expect(childTexts(root)).toEqual(["1.5", "2"]);
        });

        it("takes the first value of an array-typed attribute answer", () => {
            // Arrange
            const attributedModel: EformsSerializationModel = {
                nodes: {},
                fields: {
                    "BT-Amount": {
                        parentNodeId: "ND-Root",
                        xpathRelative: "cbc:Amount",
                        xsdSequenceOrder: [{ "cbc:Amount": 1 }],
                        type: "text",
                        attributes: ["BT-Amount-currency"],
                    },
                    "BT-Amount-currency": {
                        parentNodeId: "ND-Root",
                        xpathRelative: "cbc:Amount/@currencyID",
                        xsdSequenceOrder: [],
                        type: "code",
                        attributeOf: "BT-Amount",
                    },
                },
            };
            const answers = answersWith({
                "BT-Amount#0": "100",
                "BT-Amount-currency#0": ["BGN", "EUR"],
            });

            // Act
            const root = buildConceptualModel(answers, attributedModel);

            // Assert
            expect(findChild(root, "cbc:Amount")?.attributes).toEqual({
                currencyID: "BGN",
            });
        });

        it("ignores an attribute the model does not define", () => {
            // Arrange
            const attributedModel: EformsSerializationModel = {
                nodes: {},
                fields: {
                    "BT-Name": {
                        parentNodeId: "ND-Root",
                        xpathRelative: "cbc:Name",
                        xsdSequenceOrder: [{ "cbc:Name": 1 }],
                        type: "text",
                        attributes: ["BT-Missing-attribute"],
                    },
                },
            };
            const answers = answersWith({ "BT-Name#0": "Sunny Beach" });

            // Act
            const root = buildConceptualModel(answers, attributedModel);

            // Assert
            expect(findChild(root, "cbc:Name")?.attributes).toEqual({});
        });

        it("places no element for a field whose xpath has no element step", () => {
            // Arrange
            const stepless: EformsSerializationModel = {
                nodes: {},
                fields: {
                    "BT-Stepless": {
                        parentNodeId: "ND-Root",
                        xpathRelative: "",
                        xsdSequenceOrder: [],
                        type: "text",
                    },
                },
            };
            const answers = answersWith({ "BT-Stepless#0": "value" });

            // Act
            const root = buildConceptualModel(answers, stepless);

            // Assert
            expect(root.children).toEqual([]);
        });

        it("skips a preset whose field the model does not define", () => {
            // Arrange
            const answers = answersWithAmount("10");
            const presets: EformsPresetField[] = [
                {
                    fieldId: "BT-Unknown",
                    value: "CrossBorderLaw",
                    siblingFieldIds: ["BT-TEST-Amount"],
                },
            ];

            // Act
            const root = buildConceptualModel(
                answers,
                model,
                undefined,
                presets,
            );

            // Assert
            expect(childTexts(root)).toEqual(["10"]);
        });

        it("skips a preset that targets an attribute field", () => {
            // Arrange
            const attributedModel: EformsSerializationModel = {
                nodes: {},
                fields: {
                    ...model.fields,
                    "BT-TEST-Amount-currency": {
                        parentNodeId: "ND-Root",
                        xpathRelative: "cbc:TestAmount/@currencyID",
                        xsdSequenceOrder: [],
                        type: "code",
                        attributeOf: "BT-TEST-Amount",
                    },
                },
            };
            const answers = answersWithAmount("10");
            const presets: EformsPresetField[] = [
                {
                    fieldId: "BT-TEST-Amount-currency",
                    value: "EUR",
                    siblingFieldIds: ["BT-TEST-Amount"],
                },
            ];

            // Act
            const root = buildConceptualModel(
                answers,
                attributedModel,
                undefined,
                presets,
            );

            // Assert
            expect(childTexts(root)).toEqual(["10"]);
        });

        it("does not repeat a preset in a group whose own answer is already filled", () => {
            // Arrange
            const presetModel: EformsSerializationModel = {
                nodes: {},
                fields: {
                    ...model.fields,
                    "BT-Preset": {
                        parentNodeId: "ND-Root",
                        xpathRelative: "cbc:Preset",
                        xsdSequenceOrder: [{ "cbc:Preset": 2 }],
                        type: "code",
                    },
                },
            };
            const answers = answersWith({
                "BT-TEST-Amount#0": "10",
                "BT-Preset#0": "AnsweredLaw",
            });
            const presets: EformsPresetField[] = [
                {
                    fieldId: "BT-Preset",
                    value: "CrossBorderLaw",
                    siblingFieldIds: ["BT-TEST-Amount"],
                },
            ];

            // Act
            const root = buildConceptualModel(
                answers,
                presetModel,
                undefined,
                presets,
            );

            // Assert
            expect(childTexts(root)).toEqual(["10", "AnsweredLaw"]);
        });

        it("emits a preset in a group whose own answer is blank", () => {
            // Arrange
            const presetModel: EformsSerializationModel = {
                nodes: {},
                fields: {
                    ...model.fields,
                    "BT-Preset": {
                        parentNodeId: "ND-Root",
                        xpathRelative: "cbc:Preset",
                        xsdSequenceOrder: [{ "cbc:Preset": 2 }],
                        type: "code",
                    },
                },
            };
            const answers = answersWith({
                "BT-TEST-Amount#0": "10",
                "BT-Preset#0": "",
            });
            const presets: EformsPresetField[] = [
                {
                    fieldId: "BT-Preset",
                    value: "CrossBorderLaw",
                    siblingFieldIds: ["BT-TEST-Amount"],
                },
            ];

            // Act
            const root = buildConceptualModel(
                answers,
                presetModel,
                undefined,
                presets,
            );

            // Assert
            expect(childTexts(root)).toEqual(["10", "CrossBorderLaw"]);
        });

        it("keeps a date field without an element step out of the output while sorting companion dates", () => {
            // Arrange
            const dateModel: EformsSerializationModel = {
                nodes: {},
                fields: {
                    "BT-Issue-Date": {
                        parentNodeId: "ND-Root",
                        xpathRelative: "cbc:IssueDate",
                        xsdSequenceOrder: [{ "cbc:IssueDate": 1 }],
                        type: "date",
                    },
                    "BT-Stepless-Date": {
                        parentNodeId: "ND-Root",
                        xpathRelative: "",
                        xsdSequenceOrder: [],
                        type: "date",
                    },
                },
            };
            const answers = answersWith({
                "BT-Issue-Date#0": "2026-05-01",
                "BT-Stepless-Date#0": "2026-05-02",
            });

            // Act
            const root = buildConceptualModel(answers, dateModel);

            // Assert
            expect(childTexts(root)).toEqual(["2026-05-01+03:00"]);
        });

        describe("time offset", () => {
            const timeModel: EformsSerializationModel = {
                nodes: {},
                fields: {
                    "BT-End-Time": {
                        parentNodeId: "ND-Root",
                        xpathRelative: "cbc:EndTime",
                        xsdSequenceOrder: [{ "cbc:EndTime": 2 }],
                        type: "time",
                    },
                },
            };

            const dateSiblingModel: EformsSerializationModel = {
                nodes: {},
                fields: {
                    ...timeModel.fields,
                    "BT-End-Date": {
                        parentNodeId: "ND-Root",
                        xpathRelative: "cbc:EndDate",
                        xsdSequenceOrder: [{ "cbc:EndDate": 1 }],
                        type: "date",
                    },
                },
            };

            beforeEach(() => {
                vi.useFakeTimers();
                vi.setSystemTime(summerNow);
            });

            afterEach(() => {
                vi.useRealTimers();
            });

            it("stamps a time with the offset in force today when it has no companion date", () => {
                // Arrange
                const answers = answersWith({ "BT-End-Time#0": "17:00" });

                // Act
                const root = buildConceptualModel(answers, timeModel);

                // Assert
                expect(findChild(root, "cbc:EndTime")?.text).toBe(
                    `17:00:00${summerOffset}`,
                );
            });

            it("stamps a time with the offset in force on its companion date", () => {
                // Arrange
                const answers = answersWith({
                    "BT-End-Time#0": "17:00",
                    "BT-End-Date#0": "2026-01-15",
                });

                // Act
                const root = buildConceptualModel(answers, dateSiblingModel);

                // Assert
                expect(findChild(root, "cbc:EndTime")?.text).toBe(
                    `17:00:00${winterOffset}`,
                );
            });

            it("uses the first value of an array-typed companion date answer", () => {
                // Arrange
                const answers = answersWith({
                    "BT-End-Time#0": "17:00",
                    "BT-End-Date#0": ["2026-01-15", "2026-07-20"],
                });

                // Act
                const root = buildConceptualModel(answers, dateSiblingModel);

                // Assert
                expect(findChild(root, "cbc:EndTime")?.text).toBe(
                    `17:00:00${winterOffset}`,
                );
            });

            it("falls back to the offset in force today when the companion date answer is blank", () => {
                // Arrange
                const answers = answersWith({
                    "BT-End-Time#0": "17:00",
                    "BT-End-Date#0": "  ",
                });

                // Act
                const root = buildConceptualModel(answers, dateSiblingModel);

                // Assert
                expect(findChild(root, "cbc:EndTime")?.text).toBe(
                    `17:00:00${summerOffset}`,
                );
            });

            it("falls back to the offset in force today when the companion date answer is not a date", () => {
                // Arrange
                const answers = answersWith({
                    "BT-End-Time#0": "17:00",
                    "BT-End-Date#0": "not-a-date",
                });

                // Act
                const root = buildConceptualModel(answers, dateSiblingModel);

                // Assert
                expect(findChild(root, "cbc:EndTime")?.text).toBe(
                    `17:00:00${summerOffset}`,
                );
            });
        });

        describe("identifier schemes", () => {
            const schemeModel: EformsSerializationModel = {
                nodes: {},
                fields: {
                    "BT-Org-Id": {
                        parentNodeId: "ND-Root",
                        xpathRelative: "cbc:ID",
                        xsdSequenceOrder: [{ "cbc:ID": 1 }],
                        type: "id",
                        idScheme: "ORG",
                        attributes: ["BT-Org-schemeName"],
                    },
                    "BT-Org-schemeName": {
                        parentNodeId: "ND-Root",
                        xpathRelative: "cbc:ID/@schemeName",
                        xsdSequenceOrder: [],
                        type: "code",
                        attributeOf: "BT-Org-Id",
                        presetValue: "organization",
                    },
                    "BT-Lot-Id": {
                        parentNodeId: "ND-Root",
                        xpathRelative: "cbc:LotID",
                        xsdSequenceOrder: [{ "cbc:LotID": 2 }],
                        type: "id",
                        idScheme: "LOT",
                        attributes: ["BT-Lot-listName"],
                    },
                    "BT-Lot-listName": {
                        parentNodeId: "ND-Root",
                        xpathRelative: "cbc:LotID/@listName",
                        xsdSequenceOrder: [],
                        type: "code",
                        attributeOf: "BT-Lot-Id",
                        presetValue: "lot",
                    },
                    "BT-Tpo-Id": {
                        parentNodeId: "ND-Root",
                        xpathRelative: "cbc:TpoID",
                        xsdSequenceOrder: [{ "cbc:TpoID": 3 }],
                        type: "id",
                        idScheme: "TPO",
                    },
                    "BT-Ref": {
                        parentNodeId: "ND-Root",
                        xpathRelative: "cbc:Ref",
                        xsdSequenceOrder: [{ "cbc:Ref": 4 }],
                        type: "id-ref",
                        attributes: ["BT-Ref-schemeName"],
                    },
                    "BT-Ref-schemeName": {
                        parentNodeId: "ND-Root",
                        xpathRelative: "cbc:Ref/@schemeName",
                        xsdSequenceOrder: [],
                        type: "code",
                        attributeOf: "BT-Ref",
                    },
                },
            };

            it("recovers a reference's mandatory schemeName from the scheme of the id it points to", () => {
                // Arrange
                const answers = answersWith({
                    "BT-Org-Id#0": "ORG-0001",
                    "BT-Ref#0": "ORG-0001",
                });

                // Act
                const root = buildConceptualModel(answers, schemeModel);

                // Assert
                expect(findChild(root, "cbc:Ref")?.attributes).toEqual({
                    schemeName: "organization",
                });
            });
        });

        describe("measure units", () => {
            it("falls back to the preset unit of a measure answered without a unit", () => {
                // Arrange
                const measureModel: EformsSerializationModel = {
                    nodes: {},
                    fields: {
                        "BT-Duration": {
                            parentNodeId: "ND-Root",
                            xpathRelative: "cbc:Duration",
                            xsdSequenceOrder: [{ "cbc:Duration": 1 }],
                            type: "measure",
                            attributes: ["BT-Duration-unitCode"],
                        },
                        "BT-Duration-unitCode": {
                            parentNodeId: "ND-Root",
                            xpathRelative: "cbc:Duration/@unitCode",
                            xsdSequenceOrder: [],
                            type: "code",
                            attributeOf: "BT-Duration",
                            presetValue: "MONTH",
                        },
                    },
                };
                const answers = answersWith({ "BT-Duration#0": "6" });

                // Act
                const root = buildConceptualModel(answers, measureModel);

                // Assert
                expect(findChild(root, "cbc:Duration")?.attributes).toEqual({
                    unitCode: "MONTH",
                });
            });
        });
    });

    describe("failure", () => {
        it("refuses a measure answered without a unit code instead of guessing one", () => {
            // Arrange
            const measureModel: EformsSerializationModel = {
                nodes: {},
                fields: {
                    "BT-Duration": {
                        parentNodeId: "ND-Root",
                        xpathRelative: "cbc:Duration",
                        xsdSequenceOrder: [{ "cbc:Duration": 1 }],
                        type: "measure",
                        attributes: ["BT-Duration-unitCode"],
                    },
                    "BT-Duration-unitCode": {
                        parentNodeId: "ND-Root",
                        xpathRelative: "cbc:Duration/@unitCode",
                        xsdSequenceOrder: [],
                        type: "code",
                        attributeOf: "BT-Duration",
                    },
                },
            };
            const answers = answersWith({ "BT-Duration#0": "6" });

            // Act
            const build = () => buildConceptualModel(answers, measureModel);

            // Assert
            expect(build).toThrow(
                "Measure BT-Duration is answered without a unitCode (BT-Duration-unitCode).",
            );
        });
    });
});
