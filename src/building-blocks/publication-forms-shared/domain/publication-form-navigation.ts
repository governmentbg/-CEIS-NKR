import type { PublicationFormAnswers } from "./publication-form-answers";
import {
    selectVisibleChildSections,
    selectVisibleRootSections,
} from "./publication-form-outline";
import type { PublicationFormPageLayout } from "./publication-form-page-layout";
import { selectTabSections } from "./publication-form-pages";
import type { PublicationFormSchema } from "./publication-form-schema";

// One stop of the editor's linear walk over a form: a root section, plus the tab
// inside it when that section renders a tab strip. `tabId` is null for a section
// the layout renders as a single stacked view.
export interface PublicationFormNavigationStep {
    readonly sectionId: string;
    readonly tabId: string | null;
}

export interface PublicationFormNavigationTargets {
    readonly previous: PublicationFormNavigationStep | null;
    readonly next: PublicationFormNavigationStep | null;
}

const rootInstancePath = "0";

// The stops either side of the one on screen. The walk runs through a section's
// tabs and then on into the next visible section, so a sequential author reaches
// every stop in the order the step navigation lists them, and it stops at both
// ends rather than wrapping — a null target is a dead end the caller disables.
export function selectPublicationFormNavigationTargets(
    schema: PublicationFormSchema,
    answers: PublicationFormAnswers,
    pageLayout: PublicationFormPageLayout | undefined,
    current: PublicationFormNavigationStep,
): PublicationFormNavigationTargets {
    const steps = buildNavigationSteps(schema, answers, pageLayout);
    const currentIndex = steps.findIndex(
        (step) =>
            step.sectionId === current.sectionId &&
            step.tabId === current.tabId,
    );

    if (currentIndex < 0) {
        return { previous: null, next: null };
    }

    return {
        previous: steps[currentIndex - 1] ?? null,
        next: steps[currentIndex + 1] ?? null,
    };
}

function buildNavigationSteps(
    schema: PublicationFormSchema,
    answers: PublicationFormAnswers,
    pageLayout: PublicationFormPageLayout | undefined,
): readonly PublicationFormNavigationStep[] {
    return selectVisibleRootSections(
        schema,
        answers,
    ).flatMap<PublicationFormNavigationStep>((section) => {
        const instancePath = section.repeatable
            ? `${rootInstancePath}.0`
            : rootInstancePath;
        const { tabSections, showTabs } = selectTabSections(
            selectVisibleChildSections(section, answers, instancePath),
            pageLayout?.pages.find((page) => page.sectionId === section.id)
                ?.tabSectionIds,
        );

        return showTabs
            ? tabSections.map((tab) => ({
                  sectionId: section.id,
                  tabId: tab.id,
              }))
            : [{ sectionId: section.id, tabId: null }];
    });
}
