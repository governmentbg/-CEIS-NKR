import { describe, expect, it } from "vitest";

import {
    buildNodePageIndex,
    collectSectionNodeIds,
    findSection,
    type PublicationFormAnswers,
    type PublicationFormPageLayout,
    type PublicationFormSchema,
    type PublicationFormSection,
    resolvePageLayout,
    selectTabSections,
    validatePageLayout,
} from "../../domain";

const schema: PublicationFormSchema = {
    formKey: "test:demo",
    providerVersion: "1",
    nodes: {
        detailNote: {
            id: "detailNote",
            fieldType: "textarea",
            label: "Note",
            repeatable: false,
            readOnly: false,
        },
        budget: {
            id: "budget",
            fieldType: "amount",
            label: "Budget",
            repeatable: false,
            readOnly: false,
        },
    },
    sections: [
        {
            id: "general",
            label: "General",
            repeatable: false,
            children: [{ kind: "node", nodeId: "detailNote" }],
        },
        {
            id: "details",
            label: "Details",
            repeatable: false,
            children: [
                {
                    kind: "section",
                    section: {
                        id: "financials",
                        label: "Financials",
                        repeatable: false,
                        children: [{ kind: "node", nodeId: "budget" }],
                    },
                },
            ],
        },
    ],
};

const layout: PublicationFormPageLayout = {
    formKey: "test:demo",
    pages: [
        { id: "page-general", sectionId: "general" },
        { id: "page-details", sectionId: "details" },
        { id: "page-financials", sectionId: "financials" },
    ],
};

describe("findSection", () => {
    describe("success", () => {
        it("resolves a nested section by id", () => {
            // Act
            const section = findSection(schema, "financials");

            // Assert
            expect(section?.id).toBe("financials");
        });

        it("returns null for an unknown id", () => {
            // Act
            const section = findSection(schema, "missing");

            // Assert
            expect(section).toBeNull();
        });
    });
});

describe("validatePageLayout", () => {
    describe("success", () => {
        it("returns no errors for a layout covering every root and section", () => {
            // Act
            const errors = validatePageLayout(schema, layout);

            // Assert
            expect(errors).toEqual([]);
        });

        it("returns an error for a section id listed by more than one page", () => {
            // Arrange
            const duplicateLayout: PublicationFormPageLayout = {
                formKey: "test:demo",
                pages: [
                    ...layout.pages,
                    { id: "page-general-copy", sectionId: "general" },
                ],
            };

            // Act
            const errors = validatePageLayout(schema, duplicateLayout);

            // Assert
            expect(errors).toEqual(['Duplicate page section id "general".']);
        });

        it("returns an error for a dangling section id", () => {
            // Arrange
            const danglingLayout: PublicationFormPageLayout = {
                formKey: "test:demo",
                pages: [
                    ...layout.pages,
                    { id: "page-ghost", sectionId: "ghost" },
                ],
            };

            // Act
            const errors = validatePageLayout(schema, danglingLayout);

            // Assert
            expect(errors).toHaveLength(1);
            expect(errors[0]).toContain("ghost");
        });

        it("returns no errors when a page names a descendant as a tab", () => {
            // Arrange
            const tabbedLayout: PublicationFormPageLayout = {
                formKey: "test:demo",
                pages: [
                    { id: "page-general", sectionId: "general" },
                    {
                        id: "page-details",
                        sectionId: "details",
                        tabSectionIds: ["financials"],
                    },
                    { id: "page-financials", sectionId: "financials" },
                ],
            };

            // Act
            const errors = validatePageLayout(schema, tabbedLayout);

            // Assert
            expect(errors).toEqual([]);
        });

        it("returns an error for a tab id that resolves to no section", () => {
            // Arrange
            const ghostTabLayout: PublicationFormPageLayout = {
                formKey: "test:demo",
                pages: [
                    { id: "page-general", sectionId: "general" },
                    {
                        id: "page-details",
                        sectionId: "details",
                        tabSectionIds: ["ghostTab"],
                    },
                    { id: "page-financials", sectionId: "financials" },
                ],
            };

            // Act
            const errors = validatePageLayout(schema, ghostTabLayout);

            // Assert
            expect(errors).toHaveLength(1);
            expect(errors[0]).toContain("ghostTab");
        });

        it("returns an error for a tab id that is not a descendant of its page section", () => {
            // Arrange
            const foreignTabLayout: PublicationFormPageLayout = {
                formKey: "test:demo",
                pages: [
                    {
                        id: "page-general",
                        sectionId: "general",
                        tabSectionIds: ["financials"],
                    },
                    { id: "page-details", sectionId: "details" },
                    { id: "page-financials", sectionId: "financials" },
                ],
            };

            // Act
            const errors = validatePageLayout(schema, foreignTabLayout);

            // Assert
            expect(errors).toHaveLength(1);
            expect(errors[0]).toContain("not a descendant");
        });

        it("returns an error for a page naming its own section as a tab", () => {
            // Arrange
            const selfTabLayout: PublicationFormPageLayout = {
                formKey: "test:demo",
                pages: [
                    { id: "page-general", sectionId: "general" },
                    {
                        id: "page-details",
                        sectionId: "details",
                        tabSectionIds: ["details"],
                    },
                    { id: "page-financials", sectionId: "financials" },
                ],
            };

            // Act
            const errors = validatePageLayout(schema, selfTabLayout);

            // Assert
            expect(errors).toHaveLength(1);
            expect(errors[0]).toContain("not a descendant");
        });

        it("returns an error for a duplicate tab id on one page", () => {
            // Arrange
            const duplicateTabLayout: PublicationFormPageLayout = {
                formKey: "test:demo",
                pages: [
                    { id: "page-general", sectionId: "general" },
                    {
                        id: "page-details",
                        sectionId: "details",
                        tabSectionIds: ["financials", "financials"],
                    },
                    { id: "page-financials", sectionId: "financials" },
                ],
            };

            // Act
            const errors = validatePageLayout(schema, duplicateTabLayout);

            // Assert
            expect(
                errors.some((error) => error.includes("Duplicate tab")),
            ).toBe(true);
        });

        it("returns an error for an uncovered root section", () => {
            // Arrange
            const partialLayout: PublicationFormPageLayout = {
                formKey: "test:demo",
                pages: [{ id: "page-general", sectionId: "general" }],
            };

            // Act
            const errors = validatePageLayout(schema, partialLayout);

            // Assert
            expect(errors.some((error) => error.includes("details"))).toBe(
                true,
            );
        });
    });
});

describe("resolvePageLayout", () => {
    describe("success", () => {
        it("renders the whole form as a single page when no layout is given", () => {
            // Act
            const resolved = resolvePageLayout(schema);

            // Assert
            expect(resolved.pages).toHaveLength(1);
            expect(resolved.pages[0]?.sectionIds).toEqual([
                "general",
                "details",
            ]);
            expect(resolved.pageRootSectionIds.size).toBe(0);
        });

        it("creates one page per layout entry and tracks page roots", () => {
            // Act
            const resolved = resolvePageLayout(schema, layout);

            // Assert
            expect(resolved.pages.map((page) => page.id)).toEqual([
                "page-general",
                "page-details",
                "page-financials",
            ]);
            expect(resolved.pageRootSectionIds.has("financials")).toBe(true);
        });

        // Pins the eForms path: its derived layout names no tabs, so every
        // resolved page must keep an empty tab list and leave the renderer's
        // implicit `tabSections.length > 1` rule — and therefore TED's present
        // appearance — in force.
        it("resolves an empty tab list for a layout that names no tabs", () => {
            // Act
            const resolved = resolvePageLayout(schema, layout);

            // Assert
            expect(
                resolved.pages.every((page) => page.tabSectionIds.length === 0),
            ).toBe(true);
        });

        it("resolves an empty tab list for the single implicit page", () => {
            // Act
            const resolved = resolvePageLayout(schema);

            // Assert
            expect(resolved.pages[0]?.tabSectionIds).toEqual([]);
        });

        it("carries named tab section ids through in their authored order", () => {
            // Arrange
            const tabSectionIds = ["financials"];
            const tabbedLayout: PublicationFormPageLayout = {
                formKey: "test:demo",
                pages: [
                    { id: "page-general", sectionId: "general" },
                    {
                        id: "page-details",
                        sectionId: "details",
                        tabSectionIds,
                    },
                    { id: "page-financials", sectionId: "financials" },
                ],
            };

            // Act
            const resolved = resolvePageLayout(schema, tabbedLayout);

            // Assert
            expect(
                resolved.pages.find((page) => page.id === "page-details")
                    ?.tabSectionIds,
            ).toEqual(tabSectionIds);
        });
    });
});

describe("collectSectionNodeIds", () => {
    const rootInstancePath = "0";

    function answersWith(
        values: PublicationFormAnswers["values"],
    ): PublicationFormAnswers {
        return {
            formKey: "test:demo",
            providerVersion: "1",
            repeatableInstances: {},
            values,
        };
    }

    const hiddenSection: PublicationFormSection = {
        id: "hiddenGroup",
        label: "Hidden group",
        repeatable: false,
        hidden: true,
        children: [{ kind: "node", nodeId: "hiddenNote" }],
    };

    const conditionalSection: PublicationFormSection = {
        id: "conditionalGroup",
        label: "Conditional group",
        repeatable: false,
        visibleWhen: {
            op: "present",
            field: { id: "trigger", absolute: false },
        },
        children: [{ kind: "node", nodeId: "conditionalNote" }],
    };

    const parentSection: PublicationFormSection = {
        id: "parent",
        label: "Parent",
        repeatable: false,
        children: [
            { kind: "node", nodeId: "detailNote" },
            { kind: "section", section: hiddenSection },
            { kind: "section", section: conditionalSection },
        ],
    };

    describe("success", () => {
        it("collects direct node ids and skips descendants of a hidden section", () => {
            // Arrange
            const answers = answersWith({});

            // Act
            const nodeIds = collectSectionNodeIds(
                parentSection,
                answers,
                rootInstancePath,
            );

            // Assert
            expect(nodeIds).toEqual(["detailNote"]);
        });

        it("includes a conditional section's nodes once its predicate field is answered", () => {
            // Arrange
            const answers = answersWith({ "trigger#0": "yes" });

            // Act
            const nodeIds = collectSectionNodeIds(
                parentSection,
                answers,
                rootInstancePath,
            );

            // Assert
            expect(nodeIds).toEqual(["detailNote", "conditionalNote"]);
        });

        it("includes a conditional section's nodes when its predicate field is preset", () => {
            // Arrange
            const answers = answersWith({});
            const presetValues = { trigger: "yes" };

            // Act
            const nodeIds = collectSectionNodeIds(
                parentSection,
                answers,
                rootInstancePath,
                presetValues,
            );

            // Assert
            expect(nodeIds).toEqual(["detailNote", "conditionalNote"]);
        });

        it("traverses visible nested sections recursively", () => {
            // Arrange
            const nestedSection: PublicationFormSection = {
                id: "outer",
                label: "Outer",
                repeatable: false,
                children: [
                    {
                        kind: "section",
                        section: {
                            id: "inner",
                            label: "Inner",
                            repeatable: false,
                            children: [{ kind: "node", nodeId: "budget" }],
                        },
                    },
                ],
            };
            const answers = answersWith({});

            // Act
            const nodeIds = collectSectionNodeIds(
                nestedSection,
                answers,
                rootInstancePath,
            );

            // Assert
            expect(nodeIds).toEqual(["budget"]);
        });
    });
});

describe("buildNodePageIndex", () => {
    describe("success", () => {
        it("skips a page section id that resolves to no section", () => {
            // Arrange
            const resolved = resolvePageLayout(schema, layout);
            const pageWithGhostSection = {
                ...resolved.pages[0],
                sectionIds: ["ghost"],
            };

            // Act
            const index = buildNodePageIndex(schema, {
                ...resolved,
                pages: [pageWithGhostSection],
            });

            // Assert
            expect(index).toEqual({});
        });

        it("assigns a promoted section's node to its own page, not the ancestor", () => {
            // Arrange
            const resolved = resolvePageLayout(schema, layout);

            // Act
            const index = buildNodePageIndex(schema, resolved);

            // Assert
            expect(index.budget).toBe("page-financials");
            expect(index.detailNote).toBe("page-general");
        });
    });
});

describe("selectTabSections", () => {
    const alpha: PublicationFormSection = {
        id: "alpha",
        label: "Alpha",
        repeatable: false,
        children: [],
    };
    const beta: PublicationFormSection = {
        id: "beta",
        label: "Beta",
        repeatable: false,
        children: [],
    };
    const gamma: PublicationFormSection = {
        id: "gamma",
        label: "Gamma",
        repeatable: false,
        children: [],
    };

    describe("success", () => {
        it("returns tabs for every child section when the page names none, as the derived eForms layout relies on", () => {
            // Act
            const selection = selectTabSections([alpha, beta], undefined);

            // Assert
            expect(selection.tabSections).toEqual([alpha, beta]);
            expect(selection.stackedSections).toEqual([]);
            expect(selection.showTabs).toBe(true);
        });

        it("suppresses the tab strip for a single child section when the page names none", () => {
            // Act
            const selection = selectTabSections([alpha], undefined);

            // Assert
            expect(selection.tabSections).toEqual([alpha]);
            expect(selection.showTabs).toBe(false);
        });

        it("stacks every child section when the page names an empty tab list", () => {
            // Act
            const selection = selectTabSections([alpha, beta, gamma], []);

            // Assert
            expect(selection.tabSections).toEqual([]);
            expect(selection.stackedSections).toEqual([alpha, beta, gamma]);
            expect(selection.showTabs).toBe(false);
        });

        it("uses the named order for the tabs and stacks the sections left unnamed", () => {
            // Act
            const selection = selectTabSections(
                [alpha, beta, gamma],
                ["gamma", "alpha"],
            );

            // Assert
            expect(selection.tabSections).toEqual([gamma, alpha]);
            expect(selection.stackedSections).toEqual([beta]);
            expect(selection.showTabs).toBe(true);
        });

        it("skips a named tab section that is currently not visible", () => {
            // Act
            const selection = selectTabSections([alpha], ["alpha", "beta"]);

            // Assert
            expect(selection.tabSections).toEqual([alpha]);
            expect(selection.showTabs).toBe(true);
        });
    });
});
