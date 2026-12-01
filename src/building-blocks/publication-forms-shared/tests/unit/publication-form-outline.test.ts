import { describe, expect, it } from "vitest";

import {
    type PublicationFormAnswers,
    type PublicationFormSchema,
    type PublicationFormSection,
    selectVisibleChildSections,
    selectVisibleRootSections,
    TedPublicationFormKey,
    type VisibilityPredicate,
} from "../../domain";

const sdkVersion = "1.14.0";
const formKey = TedPublicationFormKey.ConcessionNotice;

const changeVersionPresent: VisibilityPredicate = {
    op: "present",
    field: { id: "BT-758-notice", absolute: false },
};

function section(
    id: string,
    overrides: Partial<
        Pick<PublicationFormSection, "hidden" | "visibleWhen" | "children">
    > = {},
): PublicationFormSection {
    return {
        id,
        label: id,
        repeatable: false,
        children: [],
        ...overrides,
    };
}

function schemaWith(
    sections: readonly PublicationFormSection[],
): PublicationFormSchema {
    return { formKey, providerVersion: sdkVersion, sections, nodes: {} };
}

function answersWith(
    values: PublicationFormAnswers["values"],
): PublicationFormAnswers {
    return {
        formKey,
        providerVersion: sdkVersion,
        repeatableInstances: {},
        values,
    };
}

const buyerSection = section("GR-Buyer");
const lotsGroupSection = section("GR-LotsGroup", { hidden: true });
const changeSection = section("GR-Change", {
    visibleWhen: changeVersionPresent,
});

describe("selectVisibleRootSections", () => {
    describe("success", () => {
        it("keeps a section without any visibility rule regardless of answers", () => {
            // Arrange
            const schema = schemaWith([buyerSection]);
            const answers = answersWith({});

            // Act
            const visible = selectVisibleRootSections(schema, answers);

            // Assert
            expect(visible.map((entry) => entry.id)).toContain("GR-Buyer");
        });

        it("drops a hidden section even when its fields have answers", () => {
            // Arrange
            const schema = schemaWith([buyerSection, lotsGroupSection]);
            const answers = answersWith({ "BT-137-Lot#0.0": "LOT-0001" });

            // Act
            const visible = selectVisibleRootSections(schema, answers);

            // Assert
            expect(visible.map((entry) => entry.id)).not.toContain(
                "GR-LotsGroup",
            );
        });

        it("drops a conditionally visible section on an original notice", () => {
            // Arrange
            const schema = schemaWith([buyerSection, changeSection]);
            const answers = answersWith({});

            // Act
            const visible = selectVisibleRootSections(schema, answers);

            // Assert
            expect(visible.map((entry) => entry.id)).not.toContain("GR-Change");
        });

        it("keeps a conditionally visible section once its predicate field is present", () => {
            // Arrange
            const schema = schemaWith([buyerSection, changeSection]);
            const answers = answersWith({ "BT-758-notice#0": "12345678-2024" });

            // Act
            const visible = selectVisibleRootSections(schema, answers);

            // Assert
            expect(visible.map((entry) => entry.id)).toContain("GR-Change");
        });
    });
});

describe("selectVisibleChildSections", () => {
    describe("success", () => {
        it("returns only section children, skipping node children", () => {
            // Arrange
            const purposeSection = section("GR-Procedure-Purpose");
            const parent = section("GR-Procedure", {
                children: [
                    { kind: "node", nodeId: "BT-105-Procedure" },
                    { kind: "section", section: purposeSection },
                ],
            });
            const answers = answersWith({});

            // Act
            const visible = selectVisibleChildSections(parent, answers, "0");

            // Assert
            expect(visible.map((entry) => entry.id)).toEqual([
                "GR-Procedure-Purpose",
            ]);
        });

        it("drops a hidden child section", () => {
            // Arrange
            const hiddenChild = section("GR-Procedure-Hidden", {
                hidden: true,
            });
            const visibleChild = section("GR-Procedure-Purpose");
            const parent = section("GR-Procedure", {
                children: [
                    { kind: "section", section: hiddenChild },
                    { kind: "section", section: visibleChild },
                ],
            });
            const answers = answersWith({});

            // Act
            const visible = selectVisibleChildSections(parent, answers, "0");

            // Assert
            expect(visible.map((entry) => entry.id)).toEqual([
                "GR-Procedure-Purpose",
            ]);
        });

        // The predicate reads the answer from the instance it is evaluated at,
        // from an ancestor of it, and from a row below it — the scope a relative
        // eForms reference has — but never from a sibling row, which is a
        // different entity altogether.
        it("evaluates a child visibility predicate against the given instance path", () => {
            // Arrange
            const conditionalChild = section("GR-Lot-Conditional", {
                visibleWhen: changeVersionPresent,
            });
            const parent = section("GR-Lot", {
                children: [{ kind: "section", section: conditionalChild }],
            });
            const answers = answersWith({ "BT-758-notice#0.0": "1" });

            // Act
            const visibleAtInstance = selectVisibleChildSections(
                parent,
                answers,
                "0.0",
            );
            const visibleAtAncestor = selectVisibleChildSections(
                parent,
                answers,
                "0",
            );
            const visibleAtSibling = selectVisibleChildSections(
                parent,
                answers,
                "0.1",
            );

            // Assert
            expect(visibleAtInstance.map((entry) => entry.id)).toContain(
                "GR-Lot-Conditional",
            );
            expect(visibleAtAncestor.map((entry) => entry.id)).toContain(
                "GR-Lot-Conditional",
            );
            expect(visibleAtSibling.map((entry) => entry.id)).not.toContain(
                "GR-Lot-Conditional",
            );
        });
    });
});
