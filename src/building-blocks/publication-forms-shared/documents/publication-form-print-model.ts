import type { Keyword } from "../../application/localization/keywords";
import type { Translator } from "../../application/localization/translator-core";
import type { CultureType } from "../../domain/culture-type";
import { resolveAnswerText } from "../domain/publication-form-answer-text";
import {
    answerKey,
    type PublicationFormAnswers,
    repeatableInstanceKey,
} from "../domain/publication-form-answers";
import { clearHiddenAnswers } from "../domain/publication-form-hidden-answers";
import { isSectionVisibleInContext } from "../domain/publication-form-outline";
import { withPointNumber } from "../domain/publication-form-point-number";
import {
    collectPresetValues,
    type PublicationFormNode,
    type PublicationFormSchema,
    type PublicationFormSection,
} from "../domain/publication-form-schema";
import {
    createVisibilityContext,
    evaluateVisibilityPredicate,
    type VisibilityContext,
} from "../domain/publication-form-visibility";

export interface PublicationFormPrintRow {
    readonly nodeId: string;
    // Null where the label would only repeat the heading of the section the
    // row is printed under.
    readonly label: string | null;
    readonly value: string;
}

export interface PublicationFormPrintSection {
    readonly pointNumber: string | null;
    readonly heading: string;
    readonly rows: readonly PublicationFormPrintRow[];
    readonly sections: readonly PublicationFormPrintSection[];
}

export interface PublicationFormPrintModel {
    readonly title: string;
    readonly sections: readonly PublicationFormPrintSection[];
}

export interface BuildPublicationFormPrintModelInput {
    readonly title: string;
    readonly schema: PublicationFormSchema;
    readonly answers: PublicationFormAnswers;
    readonly translate: Translator;
    readonly locale: CultureType;
}

interface PrintContext {
    readonly schema: PublicationFormSchema;
    readonly answers: PublicationFormAnswers;
    readonly translate: Translator;
    readonly locale: CultureType;
    readonly visibility: VisibilityContext;
}

const rootInstancePath = "0";
const checkboxChecked = "true";

// The printable reading of a filled publication form: the same section tree,
// order and authored point numbers the editor and the specification use, carrying
// only what was answered. Visibility is evaluated with the compiled predicates the
// editor and the UBL serializer share, so the three projections of one set of
// answers cannot disagree about what is in the notice.
//
// Callers pass the answers directly rather than a visual model: bound values are
// resolved live, and a stored document built from them would absorb a later
// concedent rename that was never in the published notice.
export function buildPublicationFormPrintModel(
    input: BuildPublicationFormPrintModelInput,
): PublicationFormPrintModel {
    const answers = clearHiddenAnswers(input.schema, input.answers);
    const context: PrintContext = {
        schema: input.schema,
        answers,
        translate: input.translate,
        locale: input.locale,
        visibility: createVisibilityContext(
            answers,
            collectPresetValues(input.schema),
        ),
    };

    return {
        title: input.title,
        sections: input.schema.sections.flatMap((section) =>
            buildSections(section, rootInstancePath, context),
        ),
    };
}

function buildSections(
    section: PublicationFormSection,
    instancePath: string,
    context: PrintContext,
): PublicationFormPrintSection[] {
    if (!isSectionVisibleInContext(section, context.visibility, instancePath)) {
        return [];
    }

    if (!section.repeatable) {
        const printed = buildSection(section, instancePath, context, "");

        return printed ? [printed] : [];
    }

    // Mirrors the editor's minimum of one instance, so an answer stored against
    // the first row of a section whose count was never written still prints. An
    // instance that turns out empty is pruned below like any other section.
    const storedCount =
        context.answers.repeatableInstances[
            repeatableInstanceKey(section.id, instancePath)
        ] ?? 0;
    const count = Math.max(1, storedCount);

    return Array.from({ length: count }, (_, index) =>
        buildSection(
            section,
            `${instancePath}.${index}`,
            context,
            count > 1 ? ` ${index + 1}` : "",
        ),
    ).filter(
        (printed): printed is PublicationFormPrintSection => printed !== null,
    );
}

// Returns null for a section that contributed nothing, which prunes empty
// branches bottom-up: a parent whose every child pruned prunes with them.
function buildSection(
    section: PublicationFormSection,
    instancePath: string,
    context: PrintContext,
    headingSuffix: string,
): PublicationFormPrintSection | null {
    const label = context.translate(section.label as Keyword);
    const rows: PublicationFormPrintRow[] = [];
    const sections: PublicationFormPrintSection[] = [];

    for (const child of section.children) {
        if (child.kind === "node") {
            const row = buildRow(child.nodeId, label, instancePath, context);

            if (row) {
                rows.push(row);
            }

            continue;
        }

        sections.push(...buildSections(child.section, instancePath, context));
    }

    if (rows.length === 0 && sections.length === 0) {
        return null;
    }

    return {
        pointNumber: section.pointNumber ?? null,
        heading: `${withPointNumber(label, section.pointNumber)}${headingSuffix}`,
        rows,
        sections,
    };
}

function buildRow(
    nodeId: string,
    sectionLabel: string,
    instancePath: string,
    context: PrintContext,
): PublicationFormPrintRow | null {
    const node = context.schema.nodes[nodeId];

    if (!node || node.hidden || !isNodeVisible(node, instancePath, context)) {
        return null;
    }

    if (
        node.fieldType === "checkbox" &&
        !isCheckboxChecked(node, instancePath, context)
    ) {
        return null;
    }

    const value = resolveAnswerText(
        node,
        instancePath,
        context.answers,
        context.locale,
        context.translate,
    );

    if (value === "") {
        return null;
    }

    const label = withPointNumber(
        context.translate(node.label as Keyword),
        node.pointNumber,
    );

    return {
        nodeId,
        label: label === sectionLabel ? null : label,
        value,
    };
}

function isCheckboxChecked(
    node: PublicationFormNode,
    instancePath: string,
    context: PrintContext,
): boolean {
    const answer = context.answers.values[answerKey(node.id, instancePath)];

    return [answer].flat()[0]?.trim() === checkboxChecked;
}

function isNodeVisible(
    node: PublicationFormNode,
    instancePath: string,
    context: PrintContext,
): boolean {
    const predicate = node.constraints?.visibleWhen;

    return (
        !predicate ||
        evaluateVisibilityPredicate(predicate, context.visibility, instancePath)
    );
}
