import { describe, expect, it } from "vitest";

import type { BgFormDefinition } from "../../application/providers/bg/definitions/bg-form-definition";
import { bgp001V1 } from "../../application/providers/bg/definitions/generated/bgp001.v1.generated";
import { concessionExecutionInfoV1 } from "../../application/providers/bg/definitions/generated/concession-execution-info.v1.generated";
import { zkAwardNoticeV1 } from "../../application/providers/bg/definitions/generated/zk-award-notice.v1.generated";
import {
    answerKey,
    type PublicationFormAnswerKey,
    type PublicationFormAnswers,
    type PublicationFormAnswerValue,
    repeatableInstanceKey,
} from "../../domain/publication-form-answers";
import { clearHiddenAnswers } from "../../domain/publication-form-hidden-answers";
import type {
    PublicationFormNode,
    PublicationFormSchema,
    PublicationFormSection,
} from "../../domain/publication-form-schema";
import type { VisibilityPredicate } from "../../domain/publication-form-visibility";

const bgFormKey = "bg:hidden-answers";
const providerVersion = "v1";
const checked = "true";

function isChecked(nodeId: string): VisibilityPredicate {
    return {
        op: "eq",
        field: { id: nodeId, absolute: false },
        value: checked,
    };
}

function isNotChecked(nodeId: string): VisibilityPredicate {
    return {
        op: "ne",
        field: { id: nodeId, absolute: false },
        value: checked,
    };
}

function node(
    id: string,
    overrides: Partial<PublicationFormNode> = {},
): PublicationFormNode {
    return {
        id,
        fieldType: "text",
        label: `str_bg_form_${id}`,
        repeatable: false,
        readOnly: false,
        ...overrides,
    };
}

function gatedNode(id: string, visibleWhen: VisibilityPredicate) {
    return node(id, { constraints: { visibleWhen } });
}

function section(
    id: string,
    children: readonly (string | PublicationFormSection)[],
    overrides: Partial<PublicationFormSection> = {},
): PublicationFormSection {
    return {
        id,
        label: `str_bg_form_section_${id}`,
        repeatable: false,
        children: children.map((child) =>
            typeof child === "string"
                ? { kind: "node" as const, nodeId: child }
                : { kind: "section" as const, section: child },
        ),
        ...overrides,
    };
}

function schemaOf(
    sections: readonly PublicationFormSection[],
    nodes: readonly PublicationFormNode[],
    formKey: string = bgFormKey,
): PublicationFormSchema {
    return {
        formKey,
        providerVersion,
        sections,
        nodes: Object.fromEntries(nodes.map((item) => [item.id, item])),
    };
}

function answersOf(
    values: Record<string, PublicationFormAnswerValue>,
    repeatableInstances: Record<string, number> = {},
    formKey: string = bgFormKey,
): PublicationFormAnswers {
    return {
        formKey,
        providerVersion,
        values: values as Record<
            PublicationFormAnswerKey,
            PublicationFormAnswerValue
        >,
        repeatableInstances,
    };
}

interface LeftOverChain {
    readonly form: string;
    readonly definition: BgFormDefinition;
    readonly shown: Record<string, string>;
    readonly leftOver: Record<string, string>;
}

function definitionAnswers(
    definition: BgFormDefinition,
    values: Record<string, PublicationFormAnswerValue>,
): PublicationFormAnswers {
    return answersOf(
        Object.fromEntries(
            Object.entries(values).map(([nodeId, value]) => [
                answerKey(nodeId),
                value,
            ]),
        ),
        {},
        definition.formKey,
    );
}

describe("clearHiddenAnswers", () => {
    describe("success", () => {
        it("returns the same answers when every answer is visible", () => {
            // Arrange
            const schema = schemaOf(
                [section("s", ["gate", "detail"])],
                [node("gate"), gatedNode("detail", isChecked("gate"))],
            );
            const answers = answersOf({
                [answerKey("gate")]: checked,
                [answerKey("detail")]: "kept",
            });

            // Act
            const visible = clearHiddenAnswers(schema, answers);

            // Assert
            expect(visible).toBe(answers);
        });

        it("clears an answer behind a closed field gate", () => {
            // Arrange
            const schema = schemaOf(
                [section("s", ["gate", "detail"])],
                [node("gate"), gatedNode("detail", isChecked("gate"))],
            );
            const answers = answersOf({
                [answerKey("gate")]: "",
                [answerKey("detail")]: "left over",
            });

            // Act
            const visible = clearHiddenAnswers(schema, answers);

            // Assert
            expect(visible.values).toEqual({ [answerKey("gate")]: "" });
        });

        it("clears the answers that depend on a hidden field still holding a value", () => {
            // Arrange
            const schema = schemaOf(
                [section("s", ["first", "second", "secondDetail"])],
                [
                    node("first"),
                    gatedNode("second", isChecked("first")),
                    gatedNode("secondDetail", isChecked("second")),
                ],
            );
            const answers = answersOf({
                [answerKey("second")]: checked,
                [answerKey("secondDetail")]: "left over",
            });

            // Act
            const visible = clearHiddenAnswers(schema, answers);

            // Assert
            expect(visible.values).toEqual({});
        });

        it("clears every row behind a closed section gate", () => {
            // Arrange
            const rows = section("rows", ["rows.name"], { repeatable: true });
            const schema = schemaOf(
                [
                    section("s", [
                        "gate",
                        section("details", ["details.note", rows], {
                            visibleWhen: isChecked("gate"),
                        }),
                    ]),
                ],
                [node("gate"), node("details.note"), node("rows.name")],
            );
            const answers = answersOf(
                {
                    [answerKey("details.note")]: "left over",
                    [answerKey("rows.name", "0.0")]: "first",
                    [answerKey("rows.name", "0.1")]: "second",
                },
                { [repeatableInstanceKey("rows", "0")]: 2 },
            );

            // Act
            const visible = clearHiddenAnswers(schema, answers);

            // Assert
            expect(visible.values).toEqual({});
        });

        it("keeps an answer whose gate opens once the hidden field it reads is cleared", () => {
            // Arrange
            const schema = schemaOf(
                [section("s", ["first", "notApplicable", "details"])],
                [
                    node("first"),
                    gatedNode("notApplicable", isChecked("first")),
                    gatedNode("details", isNotChecked("notApplicable")),
                ],
            );
            const answers = answersOf({
                [answerKey("notApplicable")]: checked,
                [answerKey("details")]: "still shown",
            });

            // Act
            const visible = clearHiddenAnswers(schema, answers);

            // Assert
            expect(visible.values).toEqual({
                [answerKey("details")]: "still shown",
            });
        });

        it("clears both answers of two gates that read each other", () => {
            // Arrange
            const schema = schemaOf(
                [section("s", ["left", "right"])],
                [
                    gatedNode("left", isNotChecked("right")),
                    gatedNode("right", isNotChecked("left")),
                ],
            );
            const answers = answersOf({
                [answerKey("left")]: checked,
                [answerKey("right")]: checked,
            });

            // Act
            const visible = clearHiddenAnswers(schema, answers);

            // Assert
            expect(visible.values).toEqual({});
        });

        it("judges the answers that depend on two gates reading each other after clearing those two", () => {
            // Arrange
            const schema = schemaOf(
                [section("s", ["left", "right", "details", "leftDetail"])],
                [
                    gatedNode("left", isNotChecked("right")),
                    gatedNode("right", isNotChecked("left")),
                    gatedNode("details", isNotChecked("left")),
                    gatedNode("leftDetail", isChecked("left")),
                ],
            );
            const answers = answersOf({
                [answerKey("left")]: checked,
                [answerKey("right")]: checked,
                [answerKey("details")]: "still shown",
                [answerKey("leftDetail")]: "left over",
            });

            // Act
            const visible = clearHiddenAnswers(schema, answers);

            // Assert
            expect(visible.values).toEqual({
                [answerKey("details")]: "still shown",
            });
        });

        it("keeps system-managed fields and sections", () => {
            // Arrange
            const schema = schemaOf(
                [
                    section("s", ["gate", "identifier"]),
                    section("system", ["system.reference"], { hidden: true }),
                ],
                [
                    node("gate"),
                    node("identifier", {
                        hidden: true,
                        constraints: { visibleWhen: isChecked("gate") },
                    }),
                    gatedNode("system.reference", isChecked("gate")),
                ],
            );
            const answers = answersOf({
                [answerKey("identifier")]: "ORG-0001",
                [answerKey("system.reference")]: "notice-01",
            });

            // Act
            const visible = clearHiddenAnswers(schema, answers);

            // Assert
            expect(visible).toBe(answers);
        });

        it("leaves the answers of a form outside the Bulgarian provider untouched", () => {
            // Arrange
            const tedFormKey = "ted:cn-19";
            const schema = schemaOf(
                [section("s", ["gate", "detail"])],
                [node("gate"), gatedNode("detail", isChecked("gate"))],
                tedFormKey,
            );
            const answers = answersOf(
                { [answerKey("detail")]: "left over" },
                {},
                tedFormKey,
            );

            // Act
            const visible = clearHiddenAnswers(schema, answers);

            // Assert
            expect(visible).toBe(answers);
        });

        it.each<LeftOverChain>([
            {
                form: "bgp001 т. 3.1",
                definition: bgp001V1,
                shown: {
                    "concessionDocumentationAccess.redactedDocumentation":
                        checked,
                },
                leftOver: {
                    "concessionDocumentationAccess.additionalUrlSelected":
                        checked,
                    "concessionDocumentationAccess.additionalUrl":
                        "https://varna.bg/concessions",
                },
            },
            {
                form: "zk-award-notice grace period",
                definition: zkAwardNoticeV1,
                shown: { "concessionRemuneration.isDue": "no" },
                leftOver: {
                    "concessionRemuneration.gracePeriod": "yes",
                    "concessionRemuneration.gracePeriod.months": "12",
                },
            },
            {
                form: "concession-execution-info interest",
                definition: concessionExecutionInfoV1,
                shown: { "interest.currentYear.hasDueAmounts": "no" },
                leftOver: {
                    "interest.currentYear.paymentStatus": "partial",
                    "interest.currentYear.partialAmount": "100",
                },
            },
            {
                form: "concession-execution-info paid amounts",
                definition: concessionExecutionInfoV1,
                shown: {
                    "concessionPayment.previousYears.hasDueAmounts": "no",
                },
                leftOver: {
                    "concessionPayment.previousYears.hasPaidAmounts": "yes",
                    "concessionPayment.previousYears.amountPaid": "100",
                },
            },
            {
                form: "concession-execution-info termination",
                definition: concessionExecutionInfoV1,
                shown: {
                    "termination.terminatedDuringYear": "yes",
                    "termination.kind": "expired",
                },
                leftOver: {
                    "termination.earlyType": "other",
                    "termination.otherLegalBasis": "чл. 146 ЗК",
                },
            },
        ])(
            "clears the left-over chain of $form",
            ({ definition, shown, leftOver }) => {
                // Arrange
                const answers = definitionAnswers(definition, {
                    ...shown,
                    ...leftOver,
                });

                // Act
                const visible = clearHiddenAnswers(definition.schema, answers);

                // Assert
                expect(visible.values).toEqual(
                    definitionAnswers(definition, shown).values,
                );
            },
        );
    });
});
