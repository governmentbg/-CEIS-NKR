import { describe, expect, it } from "vitest";

import {
    type PublicationFormAnswers,
    type PublicationFormChild,
    type PublicationFormNode,
    type PublicationFormSchema,
    type PublicationFormSection,
    TedPublicationFormKey,
    type VisibilityPredicate,
} from "@/building-blocks/publication-forms-shared/domain";
import {
    isNodeRequired,
    isNodeVisible,
    isSectionVisible,
    sectionHasVisibleContent,
} from "../../use-form-visibility";

function makeNode(
    constraints?: PublicationFormNode["constraints"],
): PublicationFormNode {
    return {
        id: "BT-772-Lot",
        fieldType: "textarea",
        label: "Late Tenderer Information Description",
        repeatable: false,
        readOnly: false,
        ...(constraints ? { constraints } : {}),
    };
}

function makeSection(
    overrides: Partial<
        Pick<PublicationFormSection, "hidden" | "visibleWhen">
    > = {},
): PublicationFormSection {
    return {
        id: "GR-Section",
        label: "Section",
        repeatable: false,
        ...overrides,
        children: [],
    };
}

const changeVersionPresent: VisibilityPredicate = {
    op: "present",
    field: { id: "BT-758-notice", absolute: false },
};

const instancePath = "0.0";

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

describe("isNodeRequired", () => {
    describe("success", () => {
        it("returns true for an unconditionally required field", () => {
            // Arrange
            const node = makeNode({ required: true });

            // Act
            const required = isNodeRequired(
                node,
                answersWith({}),
                instancePath,
            );

            // Assert
            expect(required).toBe(true);
        });

        it("returns true when the requiredWhen condition is satisfied", () => {
            // Arrange
            const node = makeNode({
                requiredWhen: {
                    op: "eq",
                    field: { id: "BT-771-Lot", absolute: false },
                    value: "late-some",
                },
            });
            const answers = answersWith({ "BT-771-Lot#0.0": "late-some" });

            // Act
            const required = isNodeRequired(node, answers, instancePath);

            // Assert
            expect(required).toBe(true);
        });

        it("returns false when the requiredWhen condition is not satisfied", () => {
            // Arrange
            const node = makeNode({
                requiredWhen: {
                    op: "eq",
                    field: { id: "BT-771-Lot", absolute: false },
                    value: "late-some",
                },
            });
            const answers = answersWith({ "BT-771-Lot#0.0": "late-none" });

            // Act
            const required = isNodeRequired(node, answers, instancePath);

            // Assert
            expect(required).toBe(false);
        });

        it("returns false when the field carries no required constraint", () => {
            // Arrange
            const node = makeNode();

            // Act
            const required = isNodeRequired(
                node,
                answersWith({}),
                instancePath,
            );

            // Assert
            expect(required).toBe(false);
        });
    });
});

describe("isNodeVisible", () => {
    describe("success", () => {
        it("returns true when the gate field is unanswered but carries a preset value", () => {
            // Arrange: BT-70-Lot is shown only when the SDK-hidden OPT-060-Lot
            // holds a value, which the notice type prefills with "performance".
            const gatedByPresetField: VisibilityPredicate = {
                op: "not",
                operand: {
                    op: "absent",
                    field: { id: "OPT-060-Lot", absolute: false },
                },
            };
            const node = makeNode({ visibleWhen: gatedByPresetField });
            const presetValues = { "OPT-060-Lot": "performance" };

            // Act
            const visibleWithPreset = isNodeVisible(
                node,
                answersWith({}),
                instancePath,
                presetValues,
            );
            const visibleWithoutPreset = isNodeVisible(
                node,
                answersWith({}),
                instancePath,
            );

            // Assert
            expect(visibleWithPreset).toBe(true);
            expect(visibleWithoutPreset).toBe(false);
        });
    });
});

describe("isSectionVisible", () => {
    describe("success", () => {
        it("returns true when the section has no visibility rule", () => {
            // Arrange
            const section = makeSection();

            // Act
            const visible = isSectionVisible(section, answersWith({}));

            // Assert
            expect(visible).toBe(true);
        });

        it("returns false for a section marked hidden", () => {
            // Arrange
            const section = makeSection({ hidden: true });

            // Act
            const visible = isSectionVisible(section, answersWith({}));

            // Assert
            expect(visible).toBe(false);
        });

        it("returns false for the change section on an original notice", () => {
            // Arrange
            const section = makeSection({ visibleWhen: changeVersionPresent });

            // Act
            const visible = isSectionVisible(section, answersWith({}));

            // Assert
            expect(visible).toBe(false);
        });

        it("returns true for the change section once the change-version identifier is set", () => {
            // Arrange
            const section = makeSection({ visibleWhen: changeVersionPresent });
            const answers = answersWith({
                "BT-758-notice#0": "12345678-2024",
            });

            // Act
            const visible = isSectionVisible(section, answers);

            // Assert
            expect(visible).toBe(true);
        });
    });
});

function fieldNode(
    id: string,
    overrides: Partial<
        Pick<PublicationFormNode, "hidden" | "constraints">
    > = {},
): PublicationFormNode {
    return {
        id,
        fieldType: "select",
        label: id,
        repeatable: false,
        readOnly: false,
        ...overrides,
    };
}

function sectionWith(
    id: string,
    children: readonly PublicationFormChild[],
    overrides: Partial<
        Pick<PublicationFormSection, "repeatable" | "visibleWhen">
    > = {},
): PublicationFormSection {
    return {
        id,
        label: id,
        repeatable: false,
        ...overrides,
        children,
    };
}

function schemaWith(
    sections: readonly PublicationFormSection[],
    nodes: Readonly<Record<string, PublicationFormNode>>,
): PublicationFormSchema {
    return {
        formKey: TedPublicationFormKey.ConcessionNotice,
        providerVersion: "1.14.0",
        sections,
        nodes,
    };
}

describe("sectionHasVisibleContent", () => {
    describe("success", () => {
        // The shape of bug 10162: the CVD contract-type group holds a single
        // field shown only while the lot is in the Clean Vehicles Directive's
        // scope (BT-717-Lot == "true").
        const cvdContractTypeGate: VisibilityPredicate = {
            op: "eq",
            field: { id: "BT-717-Lot", absolute: false },
            value: "true",
        };
        const cvdSection = sectionWith(
            "GR-Lot-TenderingTerms-CVD-type",
            [{ kind: "node", nodeId: "BT-735-Lot" }],
            { repeatable: true },
        );
        const cvdSchema = schemaWith([cvdSection], {
            "BT-735-Lot": fieldNode("BT-735-Lot", {
                constraints: { visibleWhen: cvdContractTypeGate },
            }),
        });

        it("returns false while the gate answer keeps every field hidden", () => {
            // Arrange
            const answers = answersWith({ "BT-717-Lot#0.0": "false" });

            // Act
            const hasContent = sectionHasVisibleContent(
                cvdSchema,
                cvdSection,
                answers,
                instancePath,
            );

            // Assert
            expect(hasContent).toBe(false);
        });

        it("returns true once the gate answer satisfies the field's condition", () => {
            // Arrange
            const answers = answersWith({ "BT-717-Lot#0.0": "true" });

            // Act
            const hasContent = sectionHasVisibleContent(
                cvdSchema,
                cvdSection,
                answers,
                instancePath,
            );

            // Assert
            expect(hasContent).toBe(true);
        });

        it("returns true when a nested subsection holds a visible field", () => {
            // Arrange
            const child = sectionWith("GR-Child", [
                { kind: "node", nodeId: "BT-500-Lot" },
            ]);
            const parent = sectionWith("GR-Parent", [
                { kind: "section", section: child },
            ]);
            const schema = schemaWith([parent], {
                "BT-500-Lot": fieldNode("BT-500-Lot"),
            });

            // Act
            const hasContent = sectionHasVisibleContent(
                schema,
                parent,
                answersWith({}),
                instancePath,
            );

            // Assert
            expect(hasContent).toBe(true);
        });

        it("returns false when the only field is a hidden technical identifier", () => {
            // Arrange
            const section = sectionWith("GR-Parent", [
                { kind: "node", nodeId: "OPT-300-Lot" },
            ]);
            const schema = schemaWith([section], {
                "OPT-300-Lot": fieldNode("OPT-300-Lot", { hidden: true }),
            });

            // Act
            const hasContent = sectionHasVisibleContent(
                schema,
                section,
                answersWith({}),
                instancePath,
            );

            // Assert
            expect(hasContent).toBe(false);
        });

        it("counts a field gated on a preset value as visible", () => {
            // Arrange
            const gatedByPresetField: VisibilityPredicate = {
                op: "not",
                operand: {
                    op: "absent",
                    field: { id: "OPT-060-Lot", absolute: false },
                },
            };
            const section = sectionWith("GR-Parent", [
                { kind: "node", nodeId: "BT-70-Lot" },
            ]);
            const schema = schemaWith([section], {
                "BT-70-Lot": fieldNode("BT-70-Lot", {
                    constraints: { visibleWhen: gatedByPresetField },
                }),
            });
            const presetValues = { "OPT-060-Lot": "performance" };

            // Act
            const withPreset = sectionHasVisibleContent(
                schema,
                section,
                answersWith({}),
                instancePath,
                presetValues,
            );
            const withoutPreset = sectionHasVisibleContent(
                schema,
                section,
                answersWith({}),
                instancePath,
            );

            // Assert
            expect(withPreset).toBe(true);
            expect(withoutPreset).toBe(false);
        });

        it("returns false when the only child section is another page's root", () => {
            // Arrange
            const child = sectionWith("GR-OtherPage", [
                { kind: "node", nodeId: "BT-500-Lot" },
            ]);
            const parent = sectionWith("GR-Parent", [
                { kind: "section", section: child },
            ]);
            const schema = schemaWith([parent], {
                "BT-500-Lot": fieldNode("BT-500-Lot"),
            });
            const pageRootSectionIds = new Set(["GR-OtherPage"]);

            // Act
            const hasContent = sectionHasVisibleContent(
                schema,
                parent,
                answersWith({}),
                instancePath,
                undefined,
                pageRootSectionIds,
            );

            // Assert
            expect(hasContent).toBe(false);
        });

        it("returns false when the subsection's own visibility rule is unsatisfied", () => {
            // Arrange
            const child = sectionWith(
                "GR-Child",
                [{ kind: "node", nodeId: "BT-500-Lot" }],
                { visibleWhen: changeVersionPresent },
            );
            const parent = sectionWith("GR-Parent", [
                { kind: "section", section: child },
            ]);
            const schema = schemaWith([parent], {
                "BT-500-Lot": fieldNode("BT-500-Lot"),
            });

            // Act
            const hasContent = sectionHasVisibleContent(
                schema,
                parent,
                answersWith({}),
                instancePath,
            );

            // Assert
            expect(hasContent).toBe(false);
        });
    });
});
