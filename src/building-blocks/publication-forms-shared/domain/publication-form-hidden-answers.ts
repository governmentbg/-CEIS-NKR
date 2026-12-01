import { bgFormKeyPrefix } from "./bg-form-keys";
import {
    answerKey,
    type PublicationFormAnswerKey,
    type PublicationFormAnswers,
    repeatableInstanceKey,
} from "./publication-form-answers";
import { materializedInstanceCount } from "./publication-form-instances";
import {
    collectPresetValues,
    type PublicationFormSchema,
    type PublicationFormSection,
} from "./publication-form-schema";
import {
    collectPredicateFieldIds,
    createVisibilityContext,
    evaluateVisibilityPredicate,
    type VisibilityContext,
    type VisibilityPredicate,
} from "./publication-form-visibility";

const rootInstancePath = "0";

interface HiddenAnswer {
    readonly key: PublicationFormAnswerKey;
    readonly nodeId: string;
}

type GateFieldIds = ReadonlyMap<string, ReadonlySet<string>>;

// An answer the author can no longer see is not part of a Bulgarian notice, yet
// a draft keeps it: unticking a gate hides the fields behind it without erasing
// them, and a seed may prefill a field behind a gate that is still closed. Every
// reader that decides what the notice says — the editor, validation, the printed
// document, the corrigendum comparison and the record frozen at submission —
// therefore reads the answers through here, so a field hidden with a leftover
// value cannot keep the fields that depend on it alive or satisfy a rule.
//
// Scoped to the Bulgarian forms: an eForms notice is pruned by the SDK's own
// conditions when it is serialized for TED.
export function clearHiddenAnswers(
    schema: PublicationFormSchema,
    answers: PublicationFormAnswers,
    referenceDate?: string,
): PublicationFormAnswers {
    if (!schema.formKey.startsWith(bgFormKeyPrefix)) {
        return answers;
    }

    const gateFieldIds = collectGateFieldIds(schema);
    const presetValues = collectPresetValues(schema);
    let visibleAnswers = answers;
    let hidden = collectHiddenAnswers(
        schema,
        visibleAnswers,
        presetValues,
        referenceDate,
    );

    while (hidden.length > 0) {
        // A gate that reads a field about to be cleared may open once it is —
        // "shown unless X is ticked", with X itself hidden — so an answer is
        // dropped only after the fields its gates read have settled. Gates that
        // read each other never settle: the answers of the fields on such a
        // cycle are judged as they stand and dropped first, and the answers
        // that only depend on the cycle are judged again once it is gone.
        const hiddenNodeIds = new Set(hidden.map((answer) => answer.nodeId));
        const settled = hidden.filter(
            (answer) =>
                !isGatedByAny(answer.nodeId, gateFieldIds, hiddenNodeIds),
        );
        const cleared =
            settled.length > 0
                ? settled
                : hidden.filter((answer) =>
                      isOnGateCycle(answer.nodeId, gateFieldIds),
                  );
        const values = { ...visibleAnswers.values };

        for (const { key } of cleared) {
            delete values[key];
        }

        visibleAnswers = { ...visibleAnswers, values };
        hidden = collectHiddenAnswers(
            schema,
            visibleAnswers,
            presetValues,
            referenceDate,
        );
    }

    return visibleAnswers;
}

function collectGateFieldIds(schema: PublicationFormSchema): GateFieldIds {
    const gateFieldIds = new Map<string, ReadonlySet<string>>();

    const walk = (
        section: PublicationFormSection,
        enclosingFieldIds: ReadonlySet<string>,
    ): void => {
        const sectionFieldIds = new Set(enclosingFieldIds);

        if (section.visibleWhen) {
            collectPredicateFieldIds(section.visibleWhen, sectionFieldIds);
        }

        for (const child of section.children) {
            if (child.kind === "section") {
                walk(child.section, sectionFieldIds);
                continue;
            }

            const nodeFieldIds = new Set(sectionFieldIds);
            const predicate =
                schema.nodes[child.nodeId]?.constraints?.visibleWhen;

            if (predicate) {
                collectPredicateFieldIds(predicate, nodeFieldIds);
            }

            gateFieldIds.set(child.nodeId, nodeFieldIds);
        }
    };

    for (const section of schema.sections) {
        walk(section, new Set());
    }

    return gateFieldIds;
}

function isGatedByAny(
    nodeId: string,
    gateFieldIds: GateFieldIds,
    gatingNodeIds: ReadonlySet<string>,
    visitedNodeIds: Set<string> = new Set([nodeId]),
): boolean {
    for (const fieldId of gateFieldIds.get(nodeId) ?? []) {
        if (visitedNodeIds.has(fieldId)) {
            continue;
        }

        visitedNodeIds.add(fieldId);

        if (
            gatingNodeIds.has(fieldId) ||
            isGatedByAny(fieldId, gateFieldIds, gatingNodeIds, visitedNodeIds)
        ) {
            return true;
        }
    }

    return false;
}

function isOnGateCycle(nodeId: string, gateFieldIds: GateFieldIds): boolean {
    return isGatedByAny(nodeId, gateFieldIds, new Set([nodeId]), new Set());
}

// System-managed sections and fields (`hidden`) are skipped rather than
// cleared: they are never shown, so "hidden" says nothing about whether their
// value belongs to the notice.
function collectHiddenAnswers(
    schema: PublicationFormSchema,
    answers: PublicationFormAnswers,
    presetValues: Readonly<Record<string, string>>,
    referenceDate: string | undefined,
): readonly HiddenAnswer[] {
    const context = createVisibilityContext(
        answers,
        presetValues,
        referenceDate,
    );
    const hidden: HiddenAnswer[] = [];

    const walk = (
        section: PublicationFormSection,
        instancePath: string,
        isBehindClosedGate: boolean,
    ): void => {
        if (section.hidden) {
            return;
        }

        const isClosed =
            isBehindClosedGate ||
            !isGateOpen(section.visibleWhen, context, instancePath);
        const rowPaths = section.repeatable
            ? Array.from(
                  {
                      length: materializedInstanceCount(
                          section,
                          answers.repeatableInstances[
                              repeatableInstanceKey(section.id, instancePath)
                          ] ?? 0,
                      ),
                  },
                  (_, index) => `${instancePath}.${index}`,
              )
            : [instancePath];

        for (const rowPath of rowPaths) {
            for (const child of section.children) {
                if (child.kind === "section") {
                    walk(child.section, rowPath, isClosed);
                    continue;
                }

                const node = schema.nodes[child.nodeId];
                const key = answerKey(child.nodeId, rowPath);

                if (!node || node.hidden || answers.values[key] === undefined) {
                    continue;
                }

                if (
                    isClosed ||
                    !isGateOpen(node.constraints?.visibleWhen, context, rowPath)
                ) {
                    hidden.push({ key, nodeId: node.id });
                }
            }
        }
    };

    for (const section of schema.sections) {
        walk(section, rootInstancePath, false);
    }

    return hidden;
}

function isGateOpen(
    predicate: VisibilityPredicate | undefined,
    context: VisibilityContext,
    instancePath: string,
): boolean {
    return (
        predicate === undefined ||
        evaluateVisibilityPredicate(predicate, context, instancePath)
    );
}
