import { describe, expect, it } from "vitest";

import { type Keyword, str } from "../../../application/localization/keywords";
import type { Translator } from "../../../application/localization/translator-core";
import { buildPublicationFormPrintModel } from "../../documents/publication-form-print-model";
import type { PublicationFormAnswers } from "../../domain/publication-form-answers";
import type {
    PublicationFormNode,
    PublicationFormSchema,
    PublicationFormSection,
} from "../../domain/publication-form-schema";

const formKey = "bg:test-form";
const providerVersion = "v1";
const title = "Национално обявление";

// Returns the keyword itself, so an assertion names the keyword it expects
// rather than a translation that could be edited in the catalogue.
const translate: Translator = (key) => key;

function schemaOf(
    sections: readonly PublicationFormSection[],
    nodes: Readonly<Record<string, PublicationFormNode>>,
): PublicationFormSchema {
    return { formKey, providerVersion, sections, nodes };
}

function textNode(
    id: string,
    overrides: Partial<PublicationFormNode> = {},
): PublicationFormNode {
    return {
        id,
        fieldType: "text",
        label: `label_${id}` as Keyword,
        repeatable: false,
        readOnly: false,
        ...overrides,
    };
}

function answersOf(
    values: PublicationFormAnswers["values"],
    repeatableInstances: Record<string, number> = {},
): PublicationFormAnswers {
    return { formKey, providerVersion, values, repeatableInstances };
}

describe("buildPublicationFormPrintModel", () => {
    describe("success", () => {
        it("keeps an answered field and drops an unanswered one", () => {
            // Arrange
            const answeredValue = "Столична община";
            const schema = schemaOf(
                [
                    {
                        id: "1",
                        label: "section_1" as Keyword,
                        repeatable: false,
                        children: [
                            { kind: "node", nodeId: "answered" },
                            { kind: "node", nodeId: "unanswered" },
                        ],
                    },
                ],
                {
                    answered: textNode("answered"),
                    unanswered: textNode("unanswered"),
                },
            );

            // Act
            const model = buildPublicationFormPrintModel({
                title,
                schema,
                answers: answersOf({ "answered#0": answeredValue }),
                translate,
                locale: "bg",
            });

            // Assert
            expect(model.sections).toHaveLength(1);
            expect(model.sections[0].rows).toEqual([
                {
                    nodeId: "answered",
                    label: "label_answered",
                    value: answeredValue,
                },
            ]);
        });

        it("prunes a section whose every field is unanswered", () => {
            // Arrange
            const schema = schemaOf(
                [
                    {
                        id: "1",
                        label: "section_1" as Keyword,
                        repeatable: false,
                        children: [{ kind: "node", nodeId: "unanswered" }],
                    },
                ],
                { unanswered: textNode("unanswered") },
            );

            // Act
            const model = buildPublicationFormPrintModel({
                title,
                schema,
                answers: answersOf({}),
                translate,
                locale: "bg",
            });

            // Assert
            expect(model.sections).toEqual([]);
        });

        it("prunes a parent whose only child section pruned", () => {
            // Arrange
            const schema = schemaOf(
                [
                    {
                        id: "1",
                        label: "section_1" as Keyword,
                        repeatable: false,
                        children: [
                            {
                                kind: "section",
                                section: {
                                    id: "1.1",
                                    label: "section_1_1" as Keyword,
                                    repeatable: false,
                                    children: [
                                        { kind: "node", nodeId: "unanswered" },
                                    ],
                                },
                            },
                        ],
                    },
                ],
                { unanswered: textNode("unanswered") },
            );

            // Act
            const model = buildPublicationFormPrintModel({
                title,
                schema,
                answers: answersOf({}),
                translate,
                locale: "bg",
            });

            // Assert
            expect(model.sections).toEqual([]);
        });

        it("prefixes a heading with the section's authored point number", () => {
            // Arrange
            const pointNumber = "1.3.2";
            const schema = schemaOf(
                [
                    {
                        id: "1",
                        label: "section_1" as Keyword,
                        pointNumber,
                        repeatable: false,
                        children: [{ kind: "node", nodeId: "answered" }],
                    },
                ],
                { answered: textNode("answered") },
            );

            // Act
            const model = buildPublicationFormPrintModel({
                title,
                schema,
                answers: answersOf({ "answered#0": "value" }),
                translate,
                locale: "bg",
            });

            // Assert
            expect(model.sections[0].heading).toBe(`${pointNumber} section_1`);
        });

        it("prints an option's label in the export locale rather than its code", () => {
            // Arrange
            const optionValue = "BGN";
            const bulgarianLabel = "Български лев";
            const schema = schemaOf(
                [
                    {
                        id: "1",
                        label: "section_1" as Keyword,
                        repeatable: false,
                        children: [{ kind: "node", nodeId: "currencyChoice" }],
                    },
                ],
                {
                    currencyChoice: textNode("currencyChoice", {
                        fieldType: "select",
                        options: [
                            {
                                value: optionValue,
                                label: {
                                    bg: bulgarianLabel,
                                    en: "Bulgarian lev",
                                },
                            },
                        ],
                    }),
                },
            );

            // Act
            const model = buildPublicationFormPrintModel({
                title,
                schema,
                answers: answersOf({ "currencyChoice#0": optionValue }),
                translate,
                locale: "bg",
            });

            // Assert
            expect(model.sections[0].rows[0].value).toBe(bulgarianLabel);
        });

        it("prints the raw code of an answer whose option is gone", () => {
            // Arrange
            const retiredCode = "retired-code";
            const schema = schemaOf(
                [
                    {
                        id: "1",
                        label: "section_1" as Keyword,
                        repeatable: false,
                        children: [{ kind: "node", nodeId: "choice" }],
                    },
                ],
                {
                    choice: textNode("choice", {
                        fieldType: "select",
                        options: [
                            {
                                value: "current",
                                label: { bg: "Текущ", en: "Current" },
                            },
                        ],
                    }),
                },
            );

            // Act
            const model = buildPublicationFormPrintModel({
                title,
                schema,
                answers: answersOf({ "choice#0": retiredCode }),
                translate,
                locale: "bg",
            });

            // Assert
            expect(model.sections[0].rows[0].value).toBe(retiredCode);
        });

        it("appends the companion currency to an amount", () => {
            // Arrange
            const amount = "1500";
            const currencyLabel = "Евро";
            const schema = schemaOf(
                [
                    {
                        id: "1",
                        label: "section_1" as Keyword,
                        repeatable: false,
                        children: [{ kind: "node", nodeId: "fee" }],
                    },
                ],
                {
                    fee: textNode("fee", {
                        fieldType: "amount",
                        currency: {
                            nodeId: "fee-currency",
                            options: [
                                {
                                    value: "EUR",
                                    label: { bg: currencyLabel, en: "Euro" },
                                },
                            ],
                        },
                    }),
                },
            );

            // Act
            const model = buildPublicationFormPrintModel({
                title,
                schema,
                answers: answersOf({
                    "fee#0": amount,
                    "fee-currency#0": "EUR",
                }),
                translate,
                locale: "bg",
            });

            // Assert
            expect(model.sections[0].rows[0].value).toBe(
                `${amount} ${currencyLabel}`,
            );
        });

        it("prints a checked checkbox as the yes keyword", () => {
            // Arrange
            const schema = schemaOf(
                [
                    {
                        id: "1",
                        label: "section_1" as Keyword,
                        repeatable: false,
                        children: [{ kind: "node", nodeId: "agreed" }],
                    },
                ],
                { agreed: textNode("agreed", { fieldType: "checkbox" }) },
            );

            // Act
            const model = buildPublicationFormPrintModel({
                title,
                schema,
                answers: answersOf({ "agreed#0": "true" }),
                translate,
                locale: "bg",
            });

            // Assert
            expect(model.sections[0].rows[0].value).toBe(
                str.publicationForms.export.yes,
            );
        });

        it("omits an unchecked checkbox while keeping the checked ones", () => {
            // Arrange
            const schema = schemaOf(
                [
                    {
                        id: "1",
                        label: "section_1" as Keyword,
                        repeatable: false,
                        children: [
                            { kind: "node", nodeId: "agreed" },
                            { kind: "node", nodeId: "declined" },
                        ],
                    },
                ],
                {
                    agreed: textNode("agreed", { fieldType: "checkbox" }),
                    declined: textNode("declined", { fieldType: "checkbox" }),
                },
            );

            // Act
            const model = buildPublicationFormPrintModel({
                title,
                schema,
                answers: answersOf({
                    "agreed#0": "true",
                    "declined#0": "false",
                }),
                translate,
                locale: "bg",
            });

            // Assert
            expect(model.sections[0].rows).toHaveLength(1);
            expect(model.sections[0].rows[0].value).toBe(
                str.publicationForms.export.yes,
            );
        });

        it("numbers each instance of a repeatable section answered more than once", () => {
            // Arrange
            const firstName = "Иван";
            const secondName = "Мария";
            const schema = schemaOf(
                [
                    {
                        id: "contacts",
                        label: "section_contacts" as Keyword,
                        repeatable: true,
                        children: [{ kind: "node", nodeId: "name" }],
                    },
                ],
                { name: textNode("name") },
            );

            // Act
            const model = buildPublicationFormPrintModel({
                title,
                schema,
                answers: answersOf(
                    { "name#0.0": firstName, "name#0.1": secondName },
                    { "contacts#0": 2 },
                ),
                translate,
                locale: "bg",
            });

            // Assert
            expect(model.sections.map((section) => section.heading)).toEqual([
                "section_contacts 1",
                "section_contacts 2",
            ]);
            expect(model.sections[1].rows[0].value).toBe(secondName);
        });

        it("leaves a single repeatable instance unnumbered", () => {
            // Arrange
            const onlyName = "Иван";
            const schema = schemaOf(
                [
                    {
                        id: "contacts",
                        label: "section_contacts" as Keyword,
                        repeatable: true,
                        children: [{ kind: "node", nodeId: "name" }],
                    },
                ],
                { name: textNode("name") },
            );

            // Act
            const model = buildPublicationFormPrintModel({
                title,
                schema,
                answers: answersOf(
                    { "name#0.0": onlyName },
                    { "contacts#0": 1 },
                ),
                translate,
                locale: "bg",
            });

            // Assert
            expect(model.sections).toHaveLength(1);
            expect(model.sections[0].heading).toBe("section_contacts");
        });

        it("omits a hidden node even when it carries an answer", () => {
            // Arrange
            const schema = schemaOf(
                [
                    {
                        id: "1",
                        label: "section_1" as Keyword,
                        repeatable: false,
                        children: [
                            { kind: "node", nodeId: "visible" },
                            { kind: "node", nodeId: "systemManaged" },
                        ],
                    },
                ],
                {
                    visible: textNode("visible"),
                    systemManaged: textNode("systemManaged", { hidden: true }),
                },
            );

            // Act
            const model = buildPublicationFormPrintModel({
                title,
                schema,
                answers: answersOf({
                    "visible#0": "shown",
                    "systemManaged#0": "ORG-0001",
                }),
                translate,
                locale: "bg",
            });

            // Assert
            expect(model.sections[0].rows).toEqual([
                { nodeId: "visible", label: "label_visible", value: "shown" },
            ]);
        });

        it("omits a node whose visibleWhen condition is not met", () => {
            // Arrange
            const schema = schemaOf(
                [
                    {
                        id: "1",
                        label: "section_1" as Keyword,
                        repeatable: false,
                        children: [
                            { kind: "node", nodeId: "trigger" },
                            { kind: "node", nodeId: "conditional" },
                        ],
                    },
                ],
                {
                    trigger: textNode("trigger"),
                    conditional: textNode("conditional", {
                        constraints: {
                            visibleWhen: {
                                op: "eq",
                                field: { id: "trigger", absolute: false },
                                value: "shows",
                            },
                        },
                    }),
                },
            );

            // Act
            const model = buildPublicationFormPrintModel({
                title,
                schema,
                answers: answersOf({
                    "trigger#0": "hides",
                    "conditional#0": "stale answer",
                }),
                translate,
                locale: "bg",
            });

            // Assert
            expect(model.sections[0].rows).toEqual([
                { nodeId: "trigger", label: "label_trigger", value: "hides" },
            ]);
        });

        it("omits a hidden section and everything under it", () => {
            // Arrange
            const schema = schemaOf(
                [
                    {
                        id: "1",
                        label: "section_1" as Keyword,
                        repeatable: false,
                        hidden: true,
                        children: [{ kind: "node", nodeId: "answered" }],
                    },
                ],
                { answered: textNode("answered") },
            );

            // Act
            const model = buildPublicationFormPrintModel({
                title,
                schema,
                answers: answersOf({ "answered#0": "value" }),
                translate,
                locale: "bg",
            });

            // Assert
            expect(model.sections).toEqual([]);
        });

        it("prints a field without a label when the label repeats its section's heading", () => {
            // Arrange
            const sharedLabel = "concession_name" as Keyword;
            const answeredValue = "Концесия за язовир";
            const schema = schemaOf(
                [
                    {
                        id: "2.1",
                        label: sharedLabel,
                        pointNumber: "2.1",
                        repeatable: false,
                        children: [{ kind: "node", nodeId: "name" }],
                    },
                ],
                { name: textNode("name", { label: sharedLabel }) },
            );

            // Act
            const model = buildPublicationFormPrintModel({
                title,
                schema,
                answers: answersOf({ "name#0": answeredValue }),
                translate,
                locale: "bg",
            });

            // Assert
            expect(model.sections[0].rows).toEqual([
                { nodeId: "name", label: null, value: answeredValue },
            ]);
        });

        it("keeps a ticked checkbox followed by a field with the same label", () => {
            // Arrange
            const sharedLabel = "other_email" as Keyword;
            const email = "office@example.bg";
            const schema = schemaOf(
                [
                    {
                        id: "1",
                        label: "section_1" as Keyword,
                        repeatable: false,
                        children: [
                            { kind: "node", nodeId: "otherEmailSelected" },
                            { kind: "node", nodeId: "otherEmail" },
                        ],
                    },
                ],
                {
                    otherEmailSelected: textNode("otherEmailSelected", {
                        fieldType: "checkbox",
                        label: sharedLabel,
                    }),
                    otherEmail: textNode("otherEmail", { label: sharedLabel }),
                },
            );

            // Act
            const model = buildPublicationFormPrintModel({
                title,
                schema,
                answers: answersOf({
                    "otherEmailSelected#0": "true",
                    "otherEmail#0": email,
                }),
                translate,
                locale: "bg",
            });

            // Assert
            expect(model.sections[0].rows).toEqual([
                {
                    nodeId: "otherEmailSelected",
                    label: sharedLabel,
                    value: str.publicationForms.export.yes,
                },
                { nodeId: "otherEmail", label: sharedLabel, value: email },
            ]);
        });

        it("keeps a ticked checkbox that reveals a subsection with the same label", () => {
            // Arrange
            const sharedLabel = "postal_service" as Keyword;
            const schema = schemaOf(
                [
                    {
                        id: "1.4",
                        label: "section_1_4" as Keyword,
                        repeatable: false,
                        children: [
                            { kind: "node", nodeId: "postal" },
                            {
                                kind: "section",
                                section: {
                                    id: "1.4.2",
                                    label: sharedLabel,
                                    pointNumber: "1.4.2",
                                    repeatable: false,
                                    children: [
                                        { kind: "node", nodeId: "address" },
                                    ],
                                },
                            },
                        ],
                    },
                ],
                {
                    postal: textNode("postal", {
                        fieldType: "checkbox",
                        label: sharedLabel,
                    }),
                    address: textNode("address"),
                },
            );

            // Act
            const model = buildPublicationFormPrintModel({
                title,
                schema,
                answers: answersOf({
                    "postal#0": "true",
                    "address#0": "ул. Витоша 1",
                }),
                translate,
                locale: "bg",
            });

            // Assert
            expect(model.sections[0].rows).toEqual([
                {
                    nodeId: "postal",
                    label: sharedLabel,
                    value: str.publicationForms.export.yes,
                },
            ]);
            expect(model.sections[0].sections[0].heading).toBe(
                `1.4.2 ${sharedLabel}`,
            );
        });

        it("joins a multiselect's answers into one row", () => {
            // Arrange
            const firstLabel = "Първа";
            const secondLabel = "Втора";
            const schema = schemaOf(
                [
                    {
                        id: "1",
                        label: "section_1" as Keyword,
                        repeatable: false,
                        children: [{ kind: "node", nodeId: "choices" }],
                    },
                ],
                {
                    choices: textNode("choices", {
                        fieldType: "multiselect",
                        options: [
                            {
                                value: "a",
                                label: { bg: firstLabel, en: "First" },
                            },
                            {
                                value: "b",
                                label: { bg: secondLabel, en: "Second" },
                            },
                        ],
                    }),
                },
            );

            // Act
            const model = buildPublicationFormPrintModel({
                title,
                schema,
                answers: answersOf({ "choices#0": ["a", "b"] }),
                translate,
                locale: "bg",
            });

            // Assert
            expect(model.sections[0].rows[0].value).toBe(
                `${firstLabel}, ${secondLabel}`,
            );
        });
    });
});
