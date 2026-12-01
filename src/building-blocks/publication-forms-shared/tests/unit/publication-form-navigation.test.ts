import { describe, expect, it } from "vitest";

import {
    BgPublicationFormKey,
    type PublicationFormAnswers,
    type PublicationFormPageLayout,
    type PublicationFormSchema,
    type PublicationFormSection,
    selectPublicationFormNavigationTargets,
    type VisibilityPredicate,
} from "../../domain";

const formKey = BgPublicationFormKey.ProcedureOpeningNotice;
const providerVersion = "1";

const awardMethodIsOpen: VisibilityPredicate = {
    op: "present",
    field: { id: "awardMethod", absolute: false },
};

function section(
    id: string,
    overrides: Partial<
        Pick<PublicationFormSection, "children" | "hidden" | "visibleWhen">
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

function withChildSections(
    id: string,
    children: readonly PublicationFormSection[],
): PublicationFormSection {
    return section(id, {
        children: children.map((child) => ({
            kind: "section" as const,
            section: child,
        })),
    });
}

function schemaWith(
    sections: readonly PublicationFormSection[],
): PublicationFormSchema {
    return { formKey, providerVersion, sections, nodes: {} };
}

function answersWith(
    values: PublicationFormAnswers["values"] = {},
): PublicationFormAnswers {
    return { formKey, providerVersion, repeatableInstances: {}, values };
}

// Section "2" renders its two subsections as tabs, "1" and "3" as one stacked
// view each — the shape the BG layouts author and the derived eForms layout
// falls back to.
const tabbedSchema = schemaWith([
    section("1"),
    withChildSections("2", [section("2-a"), section("2-b")]),
    section("3"),
]);

const tabbedLayout: PublicationFormPageLayout = {
    formKey,
    pages: [
        { id: "page-1", sectionId: "1", tabSectionIds: [] },
        { id: "page-2", sectionId: "2", tabSectionIds: ["2-a", "2-b"] },
        { id: "page-3", sectionId: "3", tabSectionIds: [] },
    ],
};

describe("selectPublicationFormNavigationTargets", () => {
    describe("success", () => {
        it("returns no previous target on the first stop of the form", () => {
            // Arrange
            const answers = answersWith();

            // Act
            const targets = selectPublicationFormNavigationTargets(
                tabbedSchema,
                answers,
                tabbedLayout,
                { sectionId: "1", tabId: null },
            );

            // Assert
            expect(targets.previous).toBeNull();
            expect(targets.next).toEqual({ sectionId: "2", tabId: "2-a" });
        });

        it("returns no next target on the last stop of the form", () => {
            // Arrange
            const answers = answersWith();

            // Act
            const targets = selectPublicationFormNavigationTargets(
                tabbedSchema,
                answers,
                tabbedLayout,
                { sectionId: "3", tabId: null },
            );

            // Assert
            expect(targets.previous).toEqual({ sectionId: "2", tabId: "2-b" });
            expect(targets.next).toBeNull();
        });

        it("walks to the next tab of the same section before leaving it", () => {
            // Arrange
            const answers = answersWith();

            // Act
            const targets = selectPublicationFormNavigationTargets(
                tabbedSchema,
                answers,
                tabbedLayout,
                { sectionId: "2", tabId: "2-a" },
            );

            // Assert
            expect(targets.previous).toEqual({ sectionId: "1", tabId: null });
            expect(targets.next).toEqual({ sectionId: "2", tabId: "2-b" });
        });

        it("crosses from the last tab of a section into the next section", () => {
            // Arrange
            const answers = answersWith();

            // Act
            const targets = selectPublicationFormNavigationTargets(
                tabbedSchema,
                answers,
                tabbedLayout,
                { sectionId: "2", tabId: "2-b" },
            );

            // Assert
            expect(targets.previous).toEqual({ sectionId: "2", tabId: "2-a" });
            expect(targets.next).toEqual({ sectionId: "3", tabId: null });
        });

        it("skips a hidden section", () => {
            // Arrange
            const schema = schemaWith([
                section("1"),
                section("2", { hidden: true }),
                section("3"),
            ]);
            const answers = answersWith();

            // Act
            const targets = selectPublicationFormNavigationTargets(
                schema,
                answers,
                undefined,
                { sectionId: "1", tabId: null },
            );

            // Assert
            expect(targets.next).toEqual({ sectionId: "3", tabId: null });
        });

        it("skips a tab the current answers hide", () => {
            // Arrange
            const schema = schemaWith([
                withChildSections("1", [
                    section("1-a"),
                    section("1-b", { visibleWhen: awardMethodIsOpen }),
                    section("1-c"),
                ]),
            ]);
            const layout: PublicationFormPageLayout = {
                formKey,
                pages: [
                    {
                        id: "page-1",
                        sectionId: "1",
                        tabSectionIds: ["1-a", "1-b", "1-c"],
                    },
                ],
            };
            const answers = answersWith();

            // Act
            const targets = selectPublicationFormNavigationTargets(
                schema,
                answers,
                layout,
                { sectionId: "1", tabId: "1-a" },
            );

            // Assert
            expect(targets.next).toEqual({ sectionId: "1", tabId: "1-c" });
        });

        it("keeps a tab the current answers reveal", () => {
            // Arrange
            const schema = schemaWith([
                withChildSections("1", [
                    section("1-a"),
                    section("1-b", { visibleWhen: awardMethodIsOpen }),
                ]),
            ]);
            const layout: PublicationFormPageLayout = {
                formKey,
                pages: [
                    {
                        id: "page-1",
                        sectionId: "1",
                        tabSectionIds: ["1-a", "1-b"],
                    },
                ],
            };
            const answers = answersWith({ "awardMethod#0": "open" });

            // Act
            const targets = selectPublicationFormNavigationTargets(
                schema,
                answers,
                layout,
                { sectionId: "1", tabId: "1-a" },
            );

            // Assert
            expect(targets.next).toEqual({ sectionId: "1", tabId: "1-b" });
        });

        it("treats a section without an authored layout as tabbed once it has more than one visible child", () => {
            // Arrange
            const schema = schemaWith([
                withChildSections("GR-Buyer", [
                    section("GR-Buyer-Address"),
                    section("GR-Buyer-Contact"),
                ]),
                section("GR-Procedure"),
            ]);
            const answers = answersWith();

            // Act
            const targets = selectPublicationFormNavigationTargets(
                schema,
                answers,
                undefined,
                { sectionId: "GR-Buyer", tabId: "GR-Buyer-Address" },
            );

            // Assert
            expect(targets.previous).toBeNull();
            expect(targets.next).toEqual({
                sectionId: "GR-Buyer",
                tabId: "GR-Buyer-Contact",
            });
        });

        it("reads the tab visibility of a repeatable section at its first instance", () => {
            // Arrange
            const repeatableSchema = schemaWith([
                {
                    ...withChildSections("2", [
                        section("2-a"),
                        section("2-b", { visibleWhen: awardMethodIsOpen }),
                    ]),
                    repeatable: true,
                },
            ]);
            const layout: PublicationFormPageLayout = {
                formKey,
                pages: [
                    {
                        id: "page-2",
                        sectionId: "2",
                        tabSectionIds: ["2-a", "2-b"],
                    },
                ],
            };
            const answers = answersWith({ "awardMethod#0.0": "open" });

            // Act
            const targets = selectPublicationFormNavigationTargets(
                repeatableSchema,
                answers,
                layout,
                { sectionId: "2", tabId: "2-a" },
            );

            // Assert
            expect(targets.next).toEqual({ sectionId: "2", tabId: "2-b" });
        });

        it("returns no targets for a section the current answers hide", () => {
            // Arrange
            const schema = schemaWith([
                section("1"),
                section("2", { hidden: true }),
            ]);
            const answers = answersWith();

            // Act
            const targets = selectPublicationFormNavigationTargets(
                schema,
                answers,
                undefined,
                { sectionId: "2", tabId: null },
            );

            // Assert
            expect(targets.previous).toBeNull();
            expect(targets.next).toBeNull();
        });
    });
});
