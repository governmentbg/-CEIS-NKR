import {
    createVisibilityContext,
    evaluateVisibilityPredicate,
    type PublicationFormAnswers,
    type PublicationFormNode,
    type PublicationFormSchema,
    type PublicationFormSection,
} from "@/building-blocks/publication-forms-shared/domain";

const rootInstancePath = "0";

export function isSectionVisible(
    section: PublicationFormSection,
    answers: PublicationFormAnswers,
    instancePath: string = rootInstancePath,
    presetValues?: Readonly<Record<string, string>>,
): boolean {
    if (section.hidden) {
        return false;
    }

    const predicate = section.visibleWhen;

    if (!predicate) {
        return true;
    }

    return evaluateVisibilityPredicate(
        predicate,
        createVisibilityContext(answers, presetValues),
        instancePath,
    );
}

export function isNodeVisible(
    node: PublicationFormNode,
    answers: PublicationFormAnswers,
    instancePath: string,
    presetValues?: Readonly<Record<string, string>>,
): boolean {
    const predicate = node.constraints?.visibleWhen;

    if (!predicate) {
        return true;
    }

    return evaluateVisibilityPredicate(
        predicate,
        createVisibilityContext(answers, presetValues),
        instancePath,
    );
}

// eForms gates every field of some groups on another answer (e.g. the CVD
// contract type appears only when the lot is in the Clean Vehicles Directive's
// scope), and such a group would otherwise render as an empty shell — a
// heading, an add button and blank repeatable rows with nothing inside.
export function sectionHasVisibleContent(
    schema: PublicationFormSchema,
    section: PublicationFormSection,
    answers: PublicationFormAnswers,
    instancePath: string,
    presetValues?: Readonly<Record<string, string>>,
    excludedSectionIds?: ReadonlySet<string>,
): boolean {
    return section.children.some((child) => {
        if (child.kind === "node") {
            const node = schema.nodes[child.nodeId];

            return (
                node !== undefined &&
                !node.hidden &&
                isNodeVisible(node, answers, instancePath, presetValues)
            );
        }

        return (
            !excludedSectionIds?.has(child.section.id) &&
            isSectionVisible(
                child.section,
                answers,
                instancePath,
                presetValues,
            ) &&
            sectionHasVisibleContent(
                schema,
                child.section,
                answers,
                instancePath,
                presetValues,
                excludedSectionIds,
            )
        );
    });
}

export function isNodeRequired(
    node: PublicationFormNode,
    answers: PublicationFormAnswers,
    instancePath: string,
    presetValues?: Readonly<Record<string, string>>,
): boolean {
    if (node.constraints?.required) {
        return true;
    }

    const predicate = node.constraints?.requiredWhen;

    if (!predicate) {
        return false;
    }

    return evaluateVisibilityPredicate(
        predicate,
        createVisibilityContext(answers, presetValues),
        instancePath,
    );
}
