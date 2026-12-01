import { type Keyword, str } from "../../application/localization/keywords";
import type { Translator } from "../../application/localization/translator-core";
import type { CultureType } from "../../domain/culture-type";
import { resolveAnswerText } from "./publication-form-answer-text";
import {
    answerKey,
    areAnswersEquivalent,
    type PublicationFormAnswers,
    type PublicationFormAnswerValue,
    repeatableInstanceKey,
} from "./publication-form-answers";
import { clearHiddenAnswers } from "./publication-form-hidden-answers";
import {
    collectPresetValues,
    type PublicationFormChild,
    type PublicationFormNode,
    type PublicationFormSchema,
    type PublicationFormSection,
} from "./publication-form-schema";
import {
    createVisibilityContext,
    evaluateVisibilityPredicate,
    type VisibilityContext,
} from "./publication-form-visibility";

export interface PublicationFormFieldDiff {
    readonly kind: "field";
    readonly pointNumber: string | null;
    readonly label: string;
    readonly oldValue: string;
    readonly newValue: string;
}

export interface PublicationFormInstanceGroupDiff {
    readonly kind: "group";
    readonly pointNumber: string | null;
    readonly heading: string;
    readonly entries: readonly PublicationFormDiffEntry[];
    /** Set instead of entries when the count itself changed and no identity field lets rows be matched. */
    readonly countChangeMessage: string | null;
}

export type PublicationFormDiffEntry =
    | PublicationFormFieldDiff
    | PublicationFormInstanceGroupDiff;

export interface PublicationFormAnswersDiff {
    readonly entries: readonly PublicationFormDiffEntry[];
}

export interface DiffPublicationFormAnswersInput {
    /**
     * Both snapshots are read against this one schema. Old and new answers are
     * always two publications of the same corrigendum chain (same formKey), so
     * a single schema resolves both sides without reconciling two versions.
     */
    readonly schema: PublicationFormSchema;
    readonly oldAnswers: PublicationFormAnswers;
    readonly newAnswers: PublicationFormAnswers;
    readonly locale: CultureType;
    readonly translate: Translator;
}

// Carries the input plus a per-snapshot visibility context, so a node gated by
// a `visibleWhen` predicate is checked against the answers it was actually
// read from — the old snapshot may satisfy a predicate the new one does not.
interface DiffContext extends DiffPublicationFormAnswersInput {
    readonly oldVisibility: VisibilityContext;
    readonly newVisibility: VisibilityContext;
}

const rootInstancePath = "0";
const emptyDiff: PublicationFormAnswersDiff = { entries: [] };

export function diffPublicationFormAnswers(
    input: DiffPublicationFormAnswersInput,
): PublicationFormAnswersDiff {
    const oldAnswers = clearHiddenAnswers(input.schema, input.oldAnswers);
    const newAnswers = clearHiddenAnswers(input.schema, input.newAnswers);

    if (areAnswersEquivalent(oldAnswers, newAnswers)) {
        return emptyDiff;
    }

    const presetValues = collectPresetValues(input.schema);
    const context: DiffContext = {
        ...input,
        oldAnswers,
        newAnswers,
        oldVisibility: createVisibilityContext(oldAnswers, presetValues),
        newVisibility: createVisibilityContext(newAnswers, presetValues),
    };

    const entries = walkChildren(
        input.schema.sections.map(
            (section): PublicationFormChild => ({ kind: "section", section }),
        ),
        rootInstancePath,
        rootInstancePath,
        context,
        null,
    );

    return { entries };
}

function walkChildren(
    children: readonly PublicationFormChild[],
    oldInstancePath: string,
    newInstancePath: string,
    input: DiffContext,
    pointNumber: string | null,
): readonly PublicationFormDiffEntry[] {
    const entries: PublicationFormDiffEntry[] = [];

    for (const child of children) {
        if (child.kind === "node") {
            const diff = diffNode(
                child.nodeId,
                oldInstancePath,
                newInstancePath,
                input,
                pointNumber,
            );

            if (diff) {
                entries.push(diff);
            }

            continue;
        }

        // A non-repeatable section still gets its own heading when it has
        // changes — otherwise a nested repeatable section's heading (e.g.
        // "Contracting authority" inside "Buyer and service provider") shows
        // up with its non-repeatable parent's heading missing above it.
        if (!child.section.repeatable) {
            const sectionPointNumber = child.section.pointNumber ?? pointNumber;
            const nested = walkChildren(
                child.section.children,
                oldInstancePath,
                newInstancePath,
                input,
                sectionPointNumber,
            );

            if (nested.length > 0) {
                entries.push({
                    kind: "group",
                    pointNumber: sectionPointNumber,
                    heading: input.translate(child.section.label as Keyword),
                    entries: nested,
                    countChangeMessage: null,
                });
            }

            continue;
        }

        entries.push(
            ...diffRepeatableSection(
                child.section,
                oldInstancePath,
                newInstancePath,
                input,
                pointNumber,
            ),
        );
    }

    return entries;
}

function isNodeVisible(
    node: PublicationFormNode,
    instancePath: string,
    visibility: VisibilityContext,
): boolean {
    const predicate = node.constraints?.visibleWhen;

    return (
        !predicate ||
        evaluateVisibilityPredicate(predicate, visibility, instancePath)
    );
}

function diffNode(
    nodeId: string,
    oldInstancePath: string,
    newInstancePath: string,
    input: DiffContext,
    pointNumber: string | null,
): PublicationFormFieldDiff | null {
    const node = input.schema.nodes[nodeId];

    if (!node || node.hidden) {
        return null;
    }

    // A node hidden by its `visibleWhen` predicate in a snapshot carries no
    // visible value in it — print and UBL serialization omit it the same way —
    // so a stale value stored underneath it reads as empty on that side.
    const oldValue = isNodeVisible(node, oldInstancePath, input.oldVisibility)
        ? resolveAnswerText(
              node,
              oldInstancePath,
              input.oldAnswers,
              input.locale,
              input.translate,
          )
        : "";
    const newValue = isNodeVisible(node, newInstancePath, input.newVisibility)
        ? resolveAnswerText(
              node,
              newInstancePath,
              input.newAnswers,
              input.locale,
              input.translate,
          )
        : "";

    if (oldValue === newValue) {
        return null;
    }

    return {
        kind: "field",
        pointNumber: node.pointNumber ?? pointNumber,
        label: input.translate(node.label as Keyword),
        oldValue,
        newValue,
    };
}

function diffRepeatableSection(
    section: PublicationFormSection,
    oldInstancePath: string,
    newInstancePath: string,
    input: DiffContext,
    inheritedPointNumber: string | null,
): readonly PublicationFormInstanceGroupDiff[] {
    const pointNumber = section.pointNumber ?? inheritedPointNumber;
    // Mirrors the editor's and the print model's minimum of one instance: the
    // count for the first row is not always written, so an unwritten count
    // means one untouched instance rather than zero rows to compare.
    const oldCount = Math.max(
        1,
        input.oldAnswers.repeatableInstances[
            repeatableInstanceKey(section.id, oldInstancePath)
        ] ?? 0,
    );
    const newCount = Math.max(
        1,
        input.newAnswers.repeatableInstances[
            repeatableInstanceKey(section.id, newInstancePath)
        ] ?? 0,
    );
    const heading = input.translate(section.label as Keyword);

    if (section.identity) {
        return diffByIdentity(
            section,
            section.identity.nodeId,
            oldInstancePath,
            newInstancePath,
            oldCount,
            newCount,
            input,
            pointNumber,
        );
    }

    if (oldCount !== newCount) {
        return [
            {
                kind: "group",
                pointNumber,
                heading,
                entries: [],
                countChangeMessage: input.translate(
                    str.publicationForms.diff.instanceCountChanged,
                    { oldCount, newCount },
                ),
            },
        ];
    }

    const groups: PublicationFormInstanceGroupDiff[] = [];

    for (let index = 0; index < oldCount; index += 1) {
        const rowPath = `${oldInstancePath}.${index}`;
        const entries = walkChildren(
            section.children,
            rowPath,
            rowPath,
            input,
            pointNumber,
        );

        if (entries.length > 0) {
            groups.push({
                kind: "group",
                pointNumber,
                heading: oldCount > 1 ? `${heading} ${index + 1}` : heading,
                entries,
                countChangeMessage: null,
            });
        }
    }

    return groups;
}

function diffByIdentity(
    section: PublicationFormSection,
    identityNodeId: string,
    oldInstancePath: string,
    newInstancePath: string,
    oldCount: number,
    newCount: number,
    input: DiffContext,
    pointNumber: string | null,
): readonly PublicationFormInstanceGroupDiff[] {
    const heading = input.translate(section.label as Keyword);
    const oldRows = identityRows(
        identityNodeId,
        oldInstancePath,
        oldCount,
        input.oldAnswers,
    );
    const newRows = identityRows(
        identityNodeId,
        newInstancePath,
        newCount,
        input.newAnswers,
    );
    const newById = new Map(
        newRows
            .filter((row) => row.identity !== null)
            .map((row) => [row.identity, row.path]),
    );
    // Rows without an identity value (e.g. stored before this section grew one)
    // cannot be matched by identity, so they are matched positionally against
    // each other instead of disappearing from the comparison.
    const unmatchedNewNoIdentityPaths = newRows
        .filter((row) => row.identity === null)
        .map((row) => row.path);
    let nextNoIdentityIndex = 0;
    const matchedNewIdentities = new Set<string>();
    const groups: PublicationFormInstanceGroupDiff[] = [];
    const pushRemoved = () =>
        groups.push({
            kind: "group",
            pointNumber,
            heading: `${heading} — ${input.translate(str.publicationForms.diff.instanceRemoved)}`,
            entries: [],
            countChangeMessage: null,
        });
    const pushAdded = () =>
        groups.push({
            kind: "group",
            pointNumber,
            heading: `${heading} — ${input.translate(str.publicationForms.diff.instanceAdded)}`,
            entries: [],
            countChangeMessage: null,
        });
    const pushMatched = (oldPath: string, newPath: string) => {
        const entries = walkChildren(
            section.children,
            oldPath,
            newPath,
            input,
            pointNumber,
        );

        if (entries.length > 0) {
            groups.push({
                kind: "group",
                pointNumber,
                heading,
                entries,
                countChangeMessage: null,
            });
        }
    };

    for (const oldRow of oldRows) {
        if (oldRow.identity === null) {
            const newPath = unmatchedNewNoIdentityPaths[nextNoIdentityIndex];
            nextNoIdentityIndex += 1;

            if (newPath === undefined) {
                pushRemoved();
                continue;
            }

            pushMatched(oldRow.path, newPath);
            continue;
        }

        const newPath = newById.get(oldRow.identity);

        if (newPath === undefined) {
            pushRemoved();
            continue;
        }

        matchedNewIdentities.add(oldRow.identity);
        pushMatched(oldRow.path, newPath);
    }

    for (const newRow of newRows) {
        if (
            newRow.identity !== null &&
            !matchedNewIdentities.has(newRow.identity)
        ) {
            pushAdded();
        }
    }

    for (
        let index = nextNoIdentityIndex;
        index < unmatchedNewNoIdentityPaths.length;
        index += 1
    ) {
        pushAdded();
    }

    return groups;
}

function identityRows(
    identityNodeId: string,
    parentInstancePath: string,
    count: number,
    answers: PublicationFormAnswers,
): readonly { readonly identity: string | null; readonly path: string }[] {
    const rows: { readonly identity: string | null; readonly path: string }[] =
        [];

    for (let index = 0; index < count; index += 1) {
        const path = `${parentInstancePath}.${index}`;
        const identity = firstValue(
            answers.values[answerKey(identityNodeId, path)],
        );

        rows.push({ identity, path });
    }

    return rows;
}

function firstValue(
    value: PublicationFormAnswerValue | undefined,
): string | null {
    if (!value) {
        return null;
    }

    const first = (Array.isArray(value) ? value[0] : value)?.trim();

    return first ? first : null;
}
