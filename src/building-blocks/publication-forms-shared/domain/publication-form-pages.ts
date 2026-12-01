import type { PublicationFormAnswers } from "./publication-form-answers";
import { isSectionVisibleInContext } from "./publication-form-outline";
import type { PublicationFormPageLayout } from "./publication-form-page-layout";
import type {
    PublicationFormSchema,
    PublicationFormSection,
} from "./publication-form-schema";
import {
    createVisibilityContext,
    type VisibilityContext,
} from "./publication-form-visibility";

export interface PublicationFormResolvedPage {
    readonly id: string;
    readonly titleKey?: string;
    readonly sectionIds: readonly string[];
    readonly tabSectionIds: readonly string[];
}

export interface PublicationFormResolvedLayout {
    readonly pages: readonly PublicationFormResolvedPage[];
    readonly pageRootSectionIds: ReadonlySet<string>;
}

export interface PublicationFormTabSelection {
    // The sections rendered as the tab strip, in the order the page named them.
    readonly tabSections: readonly PublicationFormSection[];
    // Visible child sections the page did not name as tabs; they render stacked.
    readonly stackedSections: readonly PublicationFormSection[];
    readonly showTabs: boolean;
}

// Decides how a page's visible child sections are laid out. `namedTabSectionIds`
// is `undefined` when the page expresses no opinion — the layout derived from an
// eForms schema — and the original implicit rule applies: tabs once there is
// more than one child section. An authored empty list is an explicit "no tabs",
// which is how BGP001's first section renders its five subsections as one
// stacked view.
export function selectTabSections(
    visibleChildSections: readonly PublicationFormSection[],
    namedTabSectionIds: readonly string[] | undefined,
): PublicationFormTabSelection {
    if (namedTabSectionIds === undefined) {
        return {
            tabSections: visibleChildSections,
            stackedSections: [],
            showTabs: visibleChildSections.length > 1,
        };
    }

    const namedIds = new Set(namedTabSectionIds);
    const tabSections = namedTabSectionIds
        .map((id) => visibleChildSections.find((section) => section.id === id))
        .filter(
            (section): section is PublicationFormSection =>
                section !== undefined,
        );

    return {
        tabSections,
        stackedSections: visibleChildSections.filter(
            (section) => !namedIds.has(section.id),
        ),
        showTabs: tabSections.length > 0,
    };
}

export function findSection(
    schema: PublicationFormSchema,
    sectionId: string,
): PublicationFormSection | null {
    for (const section of schema.sections) {
        const found = findSectionInSubtree(section, sectionId);

        if (found) {
            return found;
        }
    }

    return null;
}

export function validatePageLayout(
    schema: PublicationFormSchema,
    layout: PublicationFormPageLayout,
): readonly string[] {
    const errors: string[] = [];
    const seen = new Set<string>();

    for (const page of layout.pages) {
        if (seen.has(page.sectionId)) {
            errors.push(`Duplicate page section id "${page.sectionId}".`);
        }
        seen.add(page.sectionId);

        const pageSection = findSection(schema, page.sectionId);

        if (!pageSection) {
            errors.push(
                `Page section id "${page.sectionId}" does not resolve to a section.`,
            );
        }

        const seenTabIds = new Set<string>();

        for (const tabSectionId of page.tabSectionIds ?? []) {
            if (seenTabIds.has(tabSectionId)) {
                errors.push(
                    `Duplicate tab section id "${tabSectionId}" on page "${page.id}".`,
                );
            }
            seenTabIds.add(tabSectionId);

            if (!findSection(schema, tabSectionId)) {
                errors.push(
                    `Tab section id "${tabSectionId}" on page "${page.id}" does not resolve to a section.`,
                );

                continue;
            }

            if (
                pageSection &&
                !findSectionInChildren(pageSection, tabSectionId)
            ) {
                errors.push(
                    `Tab section id "${tabSectionId}" on page "${page.id}" is not a descendant of page section "${page.sectionId}".`,
                );
            }
        }
    }

    for (const rootSection of schema.sections) {
        if (!seen.has(rootSection.id)) {
            errors.push(
                `Root section "${rootSection.id}" is not covered by any page.`,
            );
        }
    }

    return errors;
}

export function resolvePageLayout(
    schema: PublicationFormSchema,
    layout?: PublicationFormPageLayout,
): PublicationFormResolvedLayout {
    if (!layout || layout.pages.length === 0) {
        return {
            pages: [
                {
                    id: "page-1",
                    sectionIds: schema.sections.map((section) => section.id),
                    tabSectionIds: [],
                },
            ],
            pageRootSectionIds: new Set(),
        };
    }

    const pageRootSectionIds = new Set(
        layout.pages.map((page) => page.sectionId),
    );

    return {
        pages: layout.pages.map((page) => ({
            id: page.id,
            titleKey: page.titleKey,
            sectionIds: [page.sectionId],
            tabSectionIds: page.tabSectionIds ?? [],
        })),
        pageRootSectionIds,
    };
}

export function buildNodePageIndex(
    schema: PublicationFormSchema,
    resolvedLayout: PublicationFormResolvedLayout,
): Record<string, string> {
    const index: Record<string, string> = {};

    for (const page of resolvedLayout.pages) {
        for (const sectionId of page.sectionIds) {
            const section = findSection(schema, sectionId);

            if (!section) {
                continue;
            }

            collectNodeIds(
                section,
                resolvedLayout.pageRootSectionIds,
                true,
            ).forEach((nodeId) => {
                index[nodeId] = page.id;
            });
        }
    }

    return index;
}

export function collectSectionNodeIds(
    section: PublicationFormSection,
    answers: PublicationFormAnswers,
    instancePath: string,
    presetValues?: Readonly<Record<string, string>>,
): readonly string[] {
    const context = createVisibilityContext(answers, presetValues);
    const nodeIds: string[] = [];

    appendVisibleSectionNodeIds(section, context, instancePath, nodeIds);

    return nodeIds;
}

function appendVisibleSectionNodeIds(
    section: PublicationFormSection,
    context: VisibilityContext,
    instancePath: string,
    nodeIds: string[],
): void {
    for (const child of section.children) {
        if (child.kind === "node") {
            nodeIds.push(child.nodeId);
        } else if (
            isSectionVisibleInContext(child.section, context, instancePath)
        ) {
            appendVisibleSectionNodeIds(
                child.section,
                context,
                instancePath,
                nodeIds,
            );
        }
    }
}

// Searches strictly below `section`, so a page cannot name its own section as
// one of its tabs.
function findSectionInChildren(
    section: PublicationFormSection,
    sectionId: string,
): PublicationFormSection | null {
    for (const child of section.children) {
        if (child.kind === "section") {
            const found = findSectionInSubtree(child.section, sectionId);

            if (found) {
                return found;
            }
        }
    }

    return null;
}

function findSectionInSubtree(
    section: PublicationFormSection,
    sectionId: string,
): PublicationFormSection | null {
    if (section.id === sectionId) {
        return section;
    }

    for (const child of section.children) {
        if (child.kind === "section") {
            const found = findSectionInSubtree(child.section, sectionId);

            if (found) {
                return found;
            }
        }
    }

    return null;
}

function collectNodeIds(
    section: PublicationFormSection,
    pageRootSectionIds: ReadonlySet<string>,
    isRenderRoot: boolean,
): string[] {
    if (!isRenderRoot && pageRootSectionIds.has(section.id)) {
        return [];
    }

    const nodeIds: string[] = [];

    for (const child of section.children) {
        if (child.kind === "node") {
            nodeIds.push(child.nodeId);
        } else {
            nodeIds.push(
                ...collectNodeIds(child.section, pageRootSectionIds, false),
            );
        }
    }

    return nodeIds;
}
