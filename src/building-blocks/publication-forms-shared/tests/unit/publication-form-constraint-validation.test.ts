import { describe, expect, it } from "vitest";

import { validation } from "../../../domain/validation";
import type { PublicationFormAnswers } from "../../domain/publication-form-answers";
import {
    evaluatePublicationFormRules,
    publicationFormConstraintRuleId,
} from "../../domain/publication-form-constraint-validation";
import type { PublicationFormRule } from "../../domain/publication-form-rule";
import type {
    PublicationFormNode,
    PublicationFormSchema,
    PublicationFormSection,
} from "../../domain/publication-form-schema";

const formKey = "bg:bgp001";
const providerVersion = "v1";
const checkedAt = "2026-07-30T09:00:00.000Z";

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

function schemaOf(
    sections: readonly PublicationFormSection[],
    nodes: readonly PublicationFormNode[],
    rules?: readonly PublicationFormRule[],
): PublicationFormSchema {
    return {
        formKey,
        providerVersion,
        sections,
        nodes: Object.fromEntries(nodes.map((item) => [item.id, item])),
        ...(rules ? { rules } : {}),
    };
}

function answersOf(
    values: PublicationFormAnswers["values"],
    repeatableInstances: Record<string, number> = {},
): PublicationFormAnswers {
    return { formKey, providerVersion, values, repeatableInstances };
}

function flatSection(
    nodeIds: readonly string[],
    overrides: Partial<PublicationFormSection> = {},
): PublicationFormSection {
    return {
        id: "section-1",
        label: "str_bg_form_section_1",
        repeatable: false,
        children: nodeIds.map((nodeId) => ({
            kind: "node" as const,
            nodeId,
        })),
        ...overrides,
    };
}

describe("evaluatePublicationFormRules", () => {
    describe("success", () => {
        it("passes an empty schema", () => {
            // Arrange
            const schema = schemaOf([], []);

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({}),
                checkedAt,
            );

            // Assert
            expect(report.passed).toBe(true);
            expect(report.issues).toEqual([]);
            expect(report.checkedAt).toBe(checkedAt);
        });

        it("passes when a required field is answered", () => {
            // Arrange
            const schema = schemaOf(
                [flatSection(["concessionName"])],
                [node("concessionName", { constraints: { required: true } })],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({ "concessionName#0": "Pristanishte Varna" }),
                checkedAt,
            );

            // Assert
            expect(report.passed).toBe(true);
            expect(report.issues).toEqual([]);
        });

        it("reports a required field left empty", () => {
            // Arrange
            const schema = schemaOf(
                [flatSection(["concessionName"])],
                [node("concessionName", { constraints: { required: true } })],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({}),
                checkedAt,
            );

            // Assert
            expect(report.passed).toBe(false);
            expect(report.issues).toHaveLength(1);
            expect(report.issues[0]).toMatchObject({
                severity: "error",
                nodeKey: "concessionName#0",
                ruleId: publicationFormConstraintRuleId.required,
            });
        });

        // The reader of a report renders the field by name, so the issue names
        // the label keyword rather than leaving the node id as the only clue.
        it("names the label keyword of the field an issue points at", () => {
            // Arrange
            const concessionName = node("concessionName", {
                constraints: { required: true },
            });
            const schema = schemaOf(
                [flatSection(["concessionName"])],
                [concessionName],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({}),
                checkedAt,
            );

            // Assert
            expect(report.issues[0]?.nodeLabelKey).toBe(concessionName.label);
        });

        // A form of ~200 fields cross-references its own points, so an issue
        // names the point its field is filed under as well as the field.
        it("names the point number of the section an issue's field sits in", () => {
            // Arrange
            const pointNumber = "2.2.5";
            const schema = schemaOf(
                [
                    flatSection(["concessionName"], {
                        pointNumber,
                    }),
                ],
                [node("concessionName", { constraints: { required: true } })],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({}),
                checkedAt,
            );

            // Assert
            expect(report.issues[0]?.pointNumber).toBe(pointNumber);
        });

        it("falls back to the nearest numbered ancestor for a field in an unnumbered group", () => {
            // Arrange
            const pointNumber = "3.6";
            const schema = schemaOf(
                [
                    {
                        id: "3.6",
                        label: "str_bg_form_section_3_6",
                        pointNumber,
                        repeatable: false,
                        children: [
                            {
                                kind: "section",
                                section: flatSection(["awardCriterion"], {
                                    id: "awardCriteria",
                                }),
                            },
                        ],
                    },
                ],
                [node("awardCriterion", { constraints: { required: true } })],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({}),
                checkedAt,
            );

            // Assert
            expect(report.issues[0]?.pointNumber).toBe(pointNumber);
        });

        it("leaves an issue unnumbered when no ancestor section is numbered", () => {
            // Arrange
            const schema = schemaOf(
                [flatSection(["concessionName"])],
                [node("concessionName", { constraints: { required: true } })],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({}),
                checkedAt,
            );

            // Assert
            expect(report.issues[0]?.pointNumber).toBeUndefined();
        });

        it("reports a whitespace-only answer as missing", () => {
            // Arrange
            const schema = schemaOf(
                [flatSection(["concessionName"])],
                [node("concessionName", { constraints: { required: true } })],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({ "concessionName#0": "   " }),
                checkedAt,
            );

            // Assert
            expect(report.issues).toHaveLength(1);
            expect(report.issues[0]?.ruleId).toBe(
                publicationFormConstraintRuleId.required,
            );
        });

        it("reports a conditionally required field when its condition holds", () => {
            // Arrange
            const schema = schemaOf(
                [flatSection(["euFundedProject", "projectInformation"])],
                [
                    node("euFundedProject"),
                    node("projectInformation", {
                        constraints: {
                            requiredWhen: {
                                op: "eq",
                                field: {
                                    id: "euFundedProject",
                                    absolute: false,
                                },
                                value: "true",
                            },
                        },
                    }),
                ],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({ "euFundedProject#0": "true" }),
                checkedAt,
            );

            // Assert
            expect(report.issues).toHaveLength(1);
            expect(report.issues[0]?.nodeKey).toBe("projectInformation#0");
        });

        it("raises nothing for a conditionally required field whose condition does not hold", () => {
            // Arrange
            const schema = schemaOf(
                [flatSection(["euFundedProject", "projectInformation"])],
                [
                    node("euFundedProject"),
                    node("projectInformation", {
                        constraints: {
                            requiredWhen: {
                                op: "eq",
                                field: {
                                    id: "euFundedProject",
                                    absolute: false,
                                },
                                value: "true",
                            },
                        },
                    }),
                ],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({ "euFundedProject#0": "false" }),
                checkedAt,
            );

            // Assert
            expect(report.passed).toBe(true);
            expect(report.issues).toEqual([]);
        });

        it("raises nothing for a required field hidden by its visibility predicate", () => {
            // Arrange
            const schema = schemaOf(
                [flatSection(["leasingAllowed", "leasingConditions"])],
                [
                    node("leasingAllowed"),
                    node("leasingConditions", {
                        constraints: {
                            required: true,
                            visibleWhen: {
                                op: "eq",
                                field: {
                                    id: "leasingAllowed",
                                    absolute: false,
                                },
                                value: "yes",
                            },
                        },
                    }),
                ],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({ "leasingAllowed#0": "no" }),
                checkedAt,
            );

            // Assert
            expect(report.passed).toBe(true);
            expect(report.issues).toEqual([]);
        });

        it("keeps the answer of a required field whose gate compares against the day of the check", () => {
            // Arrange
            const schema = schemaOf(
                [flatSection(["deadline", "deadlineNote"])],
                [
                    node("deadline", { fieldType: "date" }),
                    node("deadlineNote", {
                        constraints: {
                            required: true,
                            visibleWhen: {
                                op: "compareFields",
                                valueKind: "date",
                                left: {
                                    field: { id: "deadline", absolute: false },
                                },
                                cmp: ">",
                                right: { today: true },
                            },
                        },
                    }),
                ],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({
                    "deadline#0": "2026-08-15",
                    "deadlineNote#0": "answered",
                }),
                checkedAt,
            );

            // Assert
            expect(report.passed).toBe(true);
            expect(report.issues).toEqual([]);
        });

        it("raises nothing for a required node inside a section hidden by its predicate", () => {
            // Arrange
            const hiddenSubsection: PublicationFormSection = {
                id: "jointAuthorities",
                label: "str_bg_form_joint",
                repeatable: false,
                visibleWhen: {
                    op: "eq",
                    field: { id: "grantorType", absolute: false },
                    value: "jointConcessionAuthority",
                },
                children: [{ kind: "node", nodeId: "authority" }],
            };
            const schema = schemaOf(
                [
                    flatSection([], {
                        children: [
                            { kind: "node", nodeId: "grantorType" },
                            { kind: "section", section: hiddenSubsection },
                        ],
                    }),
                ],
                [
                    node("grantorType"),
                    node("authority", { constraints: { required: true } }),
                ],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({ "grantorType#0": "mayor" }),
                checkedAt,
            );

            // Assert
            expect(report.passed).toBe(true);
            expect(report.issues).toEqual([]);
        });

        it("raises nothing for a system-managed hidden node", () => {
            // Arrange
            const schema = schemaOf(
                [flatSection(["specialPermission"])],
                [
                    node("specialPermission", {
                        hidden: true,
                        presetValue: "true",
                        constraints: { required: true },
                    }),
                ],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({}),
                checkedAt,
            );

            // Assert
            expect(report.passed).toBe(true);
            expect(report.issues).toEqual([]);
        });

        it("reports an answer whose option its predicate does not offer", () => {
            // Arrange
            const schema = schemaOf(
                [flatSection(["isMigrated", "rank"])],
                [
                    node("isMigrated", { hidden: true }),
                    node("rank", {
                        fieldType: "radio",
                        options: [
                            {
                                value: "firstRanked",
                                label: { bg: "Първи", en: "First" },
                            },
                            {
                                value: "other",
                                label: { bg: "Друго", en: "Other" },
                                visibleWhen: {
                                    op: "eq",
                                    field: { id: "isMigrated", absolute: true },
                                    value: "yes",
                                },
                            },
                        ],
                    }),
                ],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({ "isMigrated#0": "no", "rank#0": "other" }),
                checkedAt,
            );

            // Assert
            expect(report.passed).toBe(false);
            expect(report.issues).toEqual([
                expect.objectContaining({
                    nodeKey: "rank#0",
                    ruleId: publicationFormConstraintRuleId.option,
                }),
            ]);
        });

        it("reports an answer whose option is print-only", () => {
            // Arrange
            const schema = schemaOf(
                [flatSection(["subject"])],
                [
                    node("subject", {
                        fieldType: "radio",
                        options: [
                            {
                                value: "construction",
                                label: { bg: "Строителство", en: "Works" },
                            },
                            {
                                value: "legacyUse",
                                label: { bg: "Ползване", en: "Use" },
                                printOnly: true,
                            },
                        ],
                    }),
                ],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({ "subject#0": "legacyUse" }),
                checkedAt,
            );

            // Assert
            expect(report.passed).toBe(false);
            expect(report.issues).toEqual([
                expect.objectContaining({
                    nodeKey: "subject#0",
                    ruleId: publicationFormConstraintRuleId.option,
                }),
            ]);
        });

        it("passes an answer whose gated option its predicate offers", () => {
            // Arrange
            const schema = schemaOf(
                [flatSection(["isMigrated", "rank"])],
                [
                    node("isMigrated", { hidden: true }),
                    node("rank", {
                        fieldType: "radio",
                        options: [
                            {
                                value: "other",
                                label: { bg: "Друго", en: "Other" },
                                visibleWhen: {
                                    op: "eq",
                                    field: { id: "isMigrated", absolute: true },
                                    value: "yes",
                                },
                            },
                        ],
                    }),
                ],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({ "isMigrated#0": "yes", "rank#0": "other" }),
                checkedAt,
            );

            // Assert
            expect(report.passed).toBe(true);
            expect(report.issues).toEqual([]);
        });

        it("reports an answer shorter than its minimum length", () => {
            // Arrange
            const schema = schemaOf(
                [flatSection(["postalCode"])],
                [node("postalCode", { constraints: { minLength: 4 } })],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({ "postalCode#0": "12" }),
                checkedAt,
            );

            // Assert
            expect(report.issues[0]?.ruleId).toBe(
                publicationFormConstraintRuleId.minLength,
            );
        });

        // A multi-value answer counts as answered on any non-empty entry, so the
        // length and pattern checks read that entry too rather than an empty one
        // that happens to come first.
        it("measures the first non-empty entry of a multi-value answer", () => {
            // Arrange
            const schema = schemaOf(
                [flatSection(["postalCode"])],
                [node("postalCode", { constraints: { minLength: 4 } })],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({ "postalCode#0": ["", "1000"] }),
                checkedAt,
            );

            // Assert
            expect(report.passed).toBe(true);
            expect(report.issues).toEqual([]);
        });

        it("reports an answer longer than its maximum length", () => {
            // Arrange
            const schema = schemaOf(
                [flatSection(["shortDescription"])],
                [node("shortDescription", { constraints: { maxLength: 5 } })],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({ "shortDescription#0": "far too long" }),
                checkedAt,
            );

            // Assert
            expect(report.issues[0]?.ruleId).toBe(
                publicationFormConstraintRuleId.maxLength,
            );
        });

        it("reports a number below its minimum", () => {
            // Arrange
            const schema = schemaOf(
                [flatSection(["durationMonths"])],
                [
                    node("durationMonths", {
                        fieldType: "number",
                        constraints: { min: 1 },
                    }),
                ],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({ "durationMonths#0": "0" }),
                checkedAt,
            );

            // Assert
            expect(report.issues[0]?.ruleId).toBe(
                publicationFormConstraintRuleId.min,
            );
        });

        it("reports a number above its maximum", () => {
            // Arrange
            const schema = schemaOf(
                [flatSection(["durationMonths"])],
                [
                    node("durationMonths", {
                        fieldType: "number",
                        constraints: { max: 420 },
                    }),
                ],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({ "durationMonths#0": "600" }),
                checkedAt,
            );

            // Assert
            expect(report.issues[0]?.ruleId).toBe(
                publicationFormConstraintRuleId.max,
            );
        });

        it("accepts a comma-decimal answer within its range", () => {
            // Arrange
            const schema = schemaOf(
                [flatSection(["estimatedValue"])],
                [
                    node("estimatedValue", {
                        fieldType: "amount",
                        constraints: { min: 1, max: 1000 },
                    }),
                ],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({ "estimatedValue#0": "123,45" }),
                checkedAt,
            );

            // Assert
            expect(report.issues).toHaveLength(0);
        });

        it("reports an answer that does not match its pattern", () => {
            // Arrange
            const schema = schemaOf(
                [flatSection(["email"])],
                [
                    node("email", {
                        constraints: { pattern: "[^@]+@[^@]+\\.[^@]+" },
                    }),
                ],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({ "email#0": "not-an-email" }),
                checkedAt,
            );

            // Assert
            expect(report.issues[0]?.ruleId).toBe(
                publicationFormConstraintRuleId.pattern,
            );
        });

        it("passes an answer that matches its pattern", () => {
            // Arrange
            const schema = schemaOf(
                [flatSection(["email"])],
                [
                    node("email", {
                        constraints: { pattern: "[^@]+@[^@]+\\.[^@]+" },
                    }),
                ],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({ "email#0": "concedent@varna.bg" }),
                checkedAt,
            );

            // Assert
            expect(report.passed).toBe(true);
        });

        it("passes a form-level rule that holds", () => {
            // Arrange
            const schema = schemaOf(
                [flatSection(["electronic"])],
                [node("electronic", { fieldType: "checkbox" })],
                [
                    {
                        ruleId: "communicationMeansRequired",
                        mustHold: {
                            op: "present",
                            field: { id: "electronic", absolute: false },
                        },
                        messageKey: "str_bg_form_rule_communication",
                    },
                ],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({ "electronic#0": "true" }),
                checkedAt,
            );

            // Assert
            expect(report.passed).toBe(true);
            expect(report.issues).toEqual([]);
        });

        it("reports a form-level rule that fails, with no node key when unanchored", () => {
            // Arrange
            const messageKey = "str_bg_form_rule_communication";
            const schema = schemaOf(
                [flatSection(["electronic"])],
                [node("electronic", { fieldType: "checkbox" })],
                [
                    {
                        ruleId: "communicationMeansRequired",
                        mustHold: {
                            op: "present",
                            field: { id: "electronic", absolute: false },
                        },
                        messageKey,
                    },
                ],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({}),
                checkedAt,
            );

            // Assert
            expect(report.passed).toBe(false);
            expect(report.issues).toHaveLength(1);
            expect(report.issues[0]).toMatchObject({
                ruleId: "communicationMeansRequired",
                messageKey,
            });
            expect(report.issues[0]?.nodeKey).toBeUndefined();
        });

        it("anchors a failing rule to its node so it renders inline", () => {
            // Arrange
            const schema = schemaOf(
                [flatSection(["additionalUrl"])],
                [node("additionalUrl")],
                [
                    {
                        ruleId: "additionalUrlRequiresFullAccess",
                        mustHold: {
                            op: "present",
                            field: { id: "nkrFullAccess", absolute: false },
                        },
                        messageKey: "str_bg_form_rule_additional_url",
                        anchorNodeId: "additionalUrl",
                    },
                ],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({}),
                checkedAt,
            );

            // Assert
            expect(report.issues[0]?.nodeKey).toBe("additionalUrl#0");
            // The rule's own message names the field, so it carries no label.
            expect(report.issues[0]?.nodeLabelKey).toBeUndefined();
        });

        // The point is derived from the anchor, not from the label, so an
        // anchored rule is locatable even though it names no field label.
        it("numbers an anchored rule from the section its anchor sits in", () => {
            // Arrange
            const pointNumber = "3.3";
            const schema = schemaOf(
                [flatSection(["additionalUrl"], { pointNumber })],
                [node("additionalUrl")],
                [
                    {
                        ruleId: "additionalUrlRequiresFullAccess",
                        mustHold: {
                            op: "present",
                            field: { id: "nkrFullAccess", absolute: false },
                        },
                        messageKey: "str_bg_form_rule_additional_url",
                        anchorNodeId: "additionalUrl",
                    },
                ],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({}),
                checkedAt,
            );

            // Assert
            expect(report.issues[0]?.pointNumber).toBe(pointNumber);
        });

        it("carries a warning rule without failing the report", () => {
            // Arrange
            const schema = schemaOf(
                [flatSection(["electronic"])],
                [node("electronic", { fieldType: "checkbox" })],
                [
                    {
                        ruleId: "advisory",
                        mustHold: {
                            op: "present",
                            field: { id: "electronic", absolute: false },
                        },
                        messageKey: "str_bg_form_rule_advisory",
                        severity: "warning",
                    },
                ],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({}),
                checkedAt,
            );

            // Assert
            expect(report.passed).toBe(true);
            expect(report.issues).toHaveLength(1);
            expect(report.issues[0]?.severity).toBe("warning");
        });

        it("evaluates a scoped rule once per materialized repeatable row", () => {
            // Arrange
            const rows: PublicationFormSection = {
                id: "awardCriteria",
                label: "str_bg_form_award",
                repeatable: true,
                children: [
                    { kind: "node", nodeId: "criterion" },
                    { kind: "node", nodeId: "relativeWeight" },
                ],
            };
            const schema = schemaOf(
                [
                    {
                        id: "section-3",
                        label: "str_bg_form_section_3",
                        repeatable: false,
                        children: [{ kind: "section", section: rows }],
                    },
                ],
                [node("criterion"), node("relativeWeight")],
                [
                    {
                        ruleId: "criterionNeedsWeight",
                        mustHold: {
                            op: "present",
                            field: { id: "relativeWeight", absolute: false },
                        },
                        messageKey: "str_bg_form_rule_weight",
                        scopeSectionId: "awardCriteria",
                        anchorNodeId: "relativeWeight",
                    },
                ],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf(
                    {
                        "criterion#0.0": "Price",
                        "relativeWeight#0.0": "60",
                        "criterion#0.1": "Quality",
                        "criterion#0.2": "Delivery",
                    },
                    { "awardCriteria#0": 3 },
                ),
                checkedAt,
            );

            // Assert
            expect(report.issues.map((issue) => issue.nodeKey)).toStrictEqual([
                "relativeWeight#0.1",
                "relativeWeight#0.2",
            ]);
        });

        it("checks required fields once per materialized repeatable row", () => {
            // Arrange
            const rows: PublicationFormSection = {
                id: "locations",
                label: "str_bg_form_locations",
                repeatable: true,
                children: [{ kind: "node", nodeId: "settlement" }],
            };
            const schema = schemaOf(
                [
                    {
                        id: "section-2",
                        label: "str_bg_form_section_2",
                        repeatable: false,
                        children: [{ kind: "section", section: rows }],
                    },
                ],
                [node("settlement", { constraints: { required: true } })],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({ "settlement#0.0": "Varna" }, { "locations#0": 2 }),
                checkedAt,
            );

            // Assert
            expect(report.issues.map((issue) => issue.nodeKey)).toStrictEqual([
                "settlement#0.1",
            ]);
        });

        it("materializes one row for a repeatable group with no stored count", () => {
            // Arrange
            const rows: PublicationFormSection = {
                id: "locations",
                label: "str_bg_form_locations",
                repeatable: true,
                children: [{ kind: "node", nodeId: "settlement" }],
            };
            const schema = schemaOf(
                [
                    {
                        id: "section-2",
                        label: "str_bg_form_section_2",
                        repeatable: false,
                        children: [{ kind: "section", section: rows }],
                    },
                ],
                [node("settlement", { constraints: { required: true } })],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({}),
                checkedAt,
            );

            // Assert
            expect(report.issues.map((issue) => issue.nodeKey)).toStrictEqual([
                "settlement#0.0",
            ]);
        });

        it("materializes no rows for a read-only repeatable group with no bound rows", () => {
            // Arrange
            const rows: PublicationFormSection = {
                id: "boundOrganizations",
                label: "str_bg_form_orgs",
                repeatable: true,
                readOnly: true,
                children: [{ kind: "node", nodeId: "organizationName" }],
            };
            const schema = schemaOf(
                [
                    {
                        id: "section-1",
                        label: "str_bg_form_section_1",
                        repeatable: false,
                        children: [{ kind: "section", section: rows }],
                    },
                ],
                [node("organizationName", { constraints: { required: true } })],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({}),
                checkedAt,
            );

            // Assert
            expect(report.passed).toBe(true);
            expect(report.issues).toEqual([]);
        });

        it("skips the pattern check when the pattern does not compile", () => {
            // Arrange
            const schema = schemaOf(
                [flatSection(["code"])],
                [node("code", { constraints: { pattern: "(" } })],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({ "code#0": "anything" }),
                checkedAt,
            );

            // Assert
            expect(report.passed).toBe(true);
            expect(report.issues).toEqual([]);
        });

        it("reports a non-numeric answer to a bounded number field", () => {
            // Arrange
            const schema = schemaOf(
                [flatSection(["durationMonths"])],
                [
                    node("durationMonths", {
                        fieldType: "number",
                        constraints: { min: 1 },
                    }),
                ],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({ "durationMonths#0": "twelve" }),
                checkedAt,
            );

            // Assert
            expect(report.issues).toEqual([
                expect.objectContaining({
                    nodeKey: "durationMonths#0",
                    ruleId: publicationFormConstraintRuleId.min,
                }),
            ]);
        });

        it("reports a malformed url answer with the url message keyword", () => {
            // Arrange
            const schema = schemaOf(
                [flatSection(["website"])],
                [
                    node("website", {
                        fieldType: "url",
                        constraints: { pattern: "https://.+" },
                    }),
                ],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({ "website#0": "ftp://registry.example.bg" }),
                checkedAt,
            );

            // Assert
            expect(report.issues).toEqual([
                expect.objectContaining({
                    nodeKey: "website#0",
                    ruleId: publicationFormConstraintRuleId.pattern,
                    messageKey: validation.keywords.invalidUrl,
                }),
            ]);
        });

        it("ignores a section child whose node is not in the schema", () => {
            // Arrange
            const schema = schemaOf([flatSection(["missingNode"])], []);

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({}),
                checkedAt,
            );

            // Assert
            expect(report.passed).toBe(true);
            expect(report.issues).toEqual([]);
        });

        it("evaluates no rows of a scoped rule whose scope section is hidden", () => {
            // Arrange
            const awardCriteria: PublicationFormSection = {
                id: "awardCriteria",
                label: "str_bg_form_award",
                repeatable: false,
                children: [{ kind: "node", nodeId: "relativeWeight" }],
            };
            const schema = schemaOf(
                [
                    {
                        id: "section-1",
                        label: "str_bg_form_section_1",
                        repeatable: false,
                        visibleWhen: {
                            op: "eq",
                            field: { id: "procedureType", absolute: true },
                            value: "open",
                        },
                        children: [{ kind: "section", section: awardCriteria }],
                    },
                ],
                [node("relativeWeight")],
                [
                    {
                        ruleId: "criterionNeedsWeight",
                        mustHold: {
                            op: "present",
                            field: { id: "relativeWeight", absolute: false },
                        },
                        messageKey: "str_bg_form_rule_weight",
                        scopeSectionId: "awardCriteria",
                    },
                ],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({ "procedureType#0": "restricted" }),
                checkedAt,
            );

            // Assert
            expect(report.passed).toBe(true);
            expect(report.issues).toEqual([]);
        });

        it("finds a scoped rule's section nested beside a node in the same section", () => {
            // Arrange
            const awardCriteria: PublicationFormSection = {
                id: "awardCriteria",
                label: "str_bg_form_award",
                repeatable: false,
                children: [{ kind: "node", nodeId: "relativeWeight" }],
            };
            const schema = schemaOf(
                [
                    flatSection(["procedureType"], {
                        children: [
                            { kind: "node", nodeId: "procedureType" },
                            { kind: "section", section: awardCriteria },
                        ],
                    }),
                ],
                [node("procedureType"), node("relativeWeight")],
                [
                    {
                        ruleId: "criterionNeedsWeight",
                        mustHold: {
                            op: "present",
                            field: { id: "relativeWeight", absolute: false },
                        },
                        messageKey: "str_bg_form_rule_weight",
                        scopeSectionId: "awardCriteria",
                    },
                ],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({ "procedureType#0": "open" }),
                checkedAt,
            );

            // Assert
            expect(report.issues.map((issue) => issue.nodeKey)).toStrictEqual([
                undefined,
            ]);
        });

        it("leaves an unanchored issue unnumbered even when the schema numbers its sections", () => {
            // Arrange
            const schema = schemaOf(
                [flatSection(["concessionName"], { pointNumber: "2.2.5" })],
                [node("concessionName")],
                [
                    {
                        ruleId: "concessionNeedsName",
                        mustHold: {
                            op: "present",
                            field: { id: "concessionName", absolute: false },
                        },
                        messageKey: "str_bg_form_rule_name",
                    },
                ],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({}),
                checkedAt,
            );

            // Assert
            expect(report.issues).toHaveLength(1);
            expect(report.issues[0]?.nodeKey).toBeUndefined();
            expect(report.issues[0]?.pointNumber).toBeUndefined();
        });

        it("leaves an issue unnumbered when its field sits outside every numbered section", () => {
            // Arrange
            const schema = schemaOf(
                [
                    flatSection(["concessionName"], { pointNumber: "2.2.5" }),
                    flatSection(["unnumberedField"], { id: "section-2" }),
                ],
                [
                    node("concessionName"),
                    node("unnumberedField", {
                        constraints: { required: true },
                    }),
                ],
            );

            // Act
            const report = evaluatePublicationFormRules(
                schema,
                answersOf({ "concessionName#0": "Бургас" }),
                checkedAt,
            );

            // Assert
            expect(report.issues).toEqual([
                expect.objectContaining({ nodeKey: "unnumberedField#0" }),
            ]);
            expect(report.issues[0]?.pointNumber).toBeUndefined();
        });
    });
});
