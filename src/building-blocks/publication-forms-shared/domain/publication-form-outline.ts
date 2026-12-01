import type { PublicationFormAnswers } from "./publication-form-answers";
import type {
    PublicationFormSchema,
    PublicationFormSection,
} from "./publication-form-schema";
import {
    createVisibilityContext,
    evaluateVisibilityPredicate,
    type VisibilityContext,
} from "./publication-form-visibility";

const rootInstancePath = "0";

export function selectVisibleRootSections(
    schema: PublicationFormSchema,
    answers: PublicationFormAnswers,
): readonly PublicationFormSection[] {
    const context = createVisibilityContext(answers);

    return schema.sections.filter((section) =>
        isSectionVisibleInContext(section, context, rootInstancePath),
    );
}

export function selectVisibleChildSections(
    section: PublicationFormSection,
    answers: PublicationFormAnswers,
    instancePath: string,
): readonly PublicationFormSection[] {
    const context = createVisibilityContext(answers);

    return section.children
        .filter((child) => child.kind === "section")
        .map((child) => child.section)
        .filter((child) =>
            isSectionVisibleInContext(child, context, instancePath),
        );
}

export function isSectionVisibleForAnswers(
    section: PublicationFormSection,
    answers: PublicationFormAnswers,
    instancePath: string,
): boolean {
    return isSectionVisibleInContext(
        section,
        createVisibilityContext(answers),
        instancePath,
    );
}

export function isSectionVisibleInContext(
    section: PublicationFormSection,
    context: VisibilityContext,
    instancePath: string,
): boolean {
    if (section.hidden) {
        return false;
    }

    if (!section.visibleWhen) {
        return true;
    }

    return evaluateVisibilityPredicate(
        section.visibleWhen,
        context,
        instancePath,
    );
}
