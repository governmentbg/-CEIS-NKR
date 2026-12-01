"use client";

import { createContext, useContext } from "react";

import {
    answerKey,
    type PublicationFormAnswerKey,
    type PublicationFormAnswers,
    type PublicationFormAnswerValue,
    type PublicationFormBoundFieldSource,
    type PublicationFormNode,
    type PublicationFormSection,
    parseAnswerKey,
    repeatableInstanceKey,
} from "@/building-blocks/publication-forms-shared/domain";

export { repeatableInstanceKey };

interface PublicationFormState {
    readonly formKey: string;
    readonly answers: PublicationFormAnswers;
    // Fixed values the SDK prefills into hidden fields, keyed by node id; the
    // visibility evaluation treats an unanswered preset field as holding them.
    readonly presetValues: Readonly<Record<string, string>>;
    // Answers the app owns, so the field is locked in that row alone — the same
    // node stays editable in a row the app leaves to the author.
    readonly readOnlyNodeKeys: ReadonlySet<string>;
    readonly boundFieldSources: Readonly<
        Partial<Record<string, PublicationFormBoundFieldSource>>
    >;
    readonly disabled: boolean;
    getValue(
        nodeId: string,
        instancePath: string,
    ): PublicationFormAnswerValue | undefined;
    setValue(
        nodeId: string,
        instancePath: string,
        value: PublicationFormAnswerValue,
    ): void;
    getInstanceCount(sectionId: string, instancePath: string): number;
    setInstanceCount(
        section: PublicationFormSection,
        instancePath: string,
        count: number,
    ): void;
    removeInstance(
        section: PublicationFormSection,
        instancePath: string,
        index: number,
    ): void;
}

const PublicationFormStateContext = createContext<PublicationFormState | null>(
    null,
);

export const PublicationFormStateProvider =
    PublicationFormStateContext.Provider;

export function usePublicationFormState(): PublicationFormState {
    const state = useContext(PublicationFormStateContext);

    if (!state) {
        throw new Error(
            "usePublicationFormState must be used within a PublicationFormStateProvider.",
        );
    }

    return state;
}

export function setAnswerValue(
    answers: PublicationFormAnswers,
    nodeId: string,
    instancePath: string,
    value: PublicationFormAnswerValue,
): PublicationFormAnswers {
    return {
        ...answers,
        values: {
            ...answers.values,
            [answerKey(nodeId, instancePath)]: value,
        },
    };
}

export function setRepeatableInstanceCount(
    answers: PublicationFormAnswers,
    sectionId: string,
    instancePath: string,
    count: number,
): PublicationFormAnswers {
    return {
        ...answers,
        repeatableInstances: {
            ...answers.repeatableInstances,
            [repeatableInstanceKey(sectionId, instancePath)]: Math.max(
                0,
                count,
            ),
        },
    };
}

// Companion answers (an amount's currency, a measure's unit) are keyed by their
// own node id but never appear as children of a section: they are rendered from
// the owning node. They are collected here too, otherwise row removal leaves
// them behind un-shifted and a surviving row pairs with a removed row's unit.
function collectSectionNodeIds(
    section: PublicationFormSection,
    nodes: Readonly<Record<string, PublicationFormNode>>,
    nodeIds: Set<string> = new Set(),
): Set<string> {
    for (const child of section.children) {
        if (child.kind === "node") {
            nodeIds.add(child.nodeId);

            const node = nodes[child.nodeId];

            if (node?.currency) {
                nodeIds.add(node.currency.nodeId);
            }

            if (node?.unit) {
                nodeIds.add(node.unit.nodeId);
            }
        } else {
            collectSectionNodeIds(child.section, nodes, nodeIds);
        }
    }

    return nodeIds;
}

function collectSectionIds(
    section: PublicationFormSection,
    sectionIds: Set<string> = new Set(),
): Set<string> {
    sectionIds.add(section.id);

    for (const child of section.children) {
        if (child.kind === "section") {
            collectSectionIds(child.section, sectionIds);
        }
    }

    return sectionIds;
}

// Re-targets a path whose removed-row segment sits right after `prefix`: null
// when it belongs to the removed row (drop it), the path with that segment
// decremented when it sits above the removed index, otherwise unchanged.
function shiftRowInPath(
    keyPath: string,
    prefix: string,
    instancePath: string,
    removedIndex: number,
): string | null {
    const rest = keyPath.slice(prefix.length);
    const separatorIndex = rest.indexOf(".");
    const rowIndex = Number(
        separatorIndex === -1 ? rest : rest.slice(0, separatorIndex),
    );

    if (rowIndex === removedIndex) {
        return null;
    }

    const shiftedRowIndex = rowIndex > removedIndex ? rowIndex - 1 : rowIndex;
    const tail = separatorIndex === -1 ? "" : rest.slice(separatorIndex);

    return `${instancePath}.${shiftedRowIndex}${tail}`;
}

export function removeRepeatableInstance(
    answers: PublicationFormAnswers,
    section: PublicationFormSection,
    nodes: Readonly<Record<string, PublicationFormNode>>,
    instancePath: string,
    index: number,
): PublicationFormAnswers {
    const prefix = `${instancePath}.`;
    const sectionNodeIds = collectSectionNodeIds(section, nodes);
    const sectionIds = collectSectionIds(section);

    const values: Record<PublicationFormAnswerKey, PublicationFormAnswerValue> =
        {};

    for (const key of Object.keys(
        answers.values,
    ) as PublicationFormAnswerKey[]) {
        const value = answers.values[key];
        const { nodeId, instancePath: keyPath } = parseAnswerKey(key);

        if (!sectionNodeIds.has(nodeId) || !keyPath.startsWith(prefix)) {
            values[key] = value;
            continue;
        }

        const shifted = shiftRowInPath(keyPath, prefix, instancePath, index);

        if (shifted !== null) {
            values[answerKey(nodeId, shifted)] = value;
        }
    }

    const ownKey = repeatableInstanceKey(section.id, instancePath);
    const repeatableInstances: Record<string, number> = {};

    for (const key of Object.keys(answers.repeatableInstances)) {
        if (key === ownKey) {
            continue;
        }

        const count = answers.repeatableInstances[key];
        const separatorIndex = key.indexOf("#");
        const keySectionId = key.slice(0, separatorIndex);
        const keyPath = key.slice(separatorIndex + 1);

        if (!sectionIds.has(keySectionId) || !keyPath.startsWith(prefix)) {
            repeatableInstances[key] = count;
            continue;
        }

        const shifted = shiftRowInPath(keyPath, prefix, instancePath, index);

        if (shifted !== null) {
            repeatableInstances[repeatableInstanceKey(keySectionId, shifted)] =
                count;
        }
    }

    const currentCount = answers.repeatableInstances[ownKey] ?? 0;
    repeatableInstances[ownKey] = Math.max(0, currentCount - 1);

    return { ...answers, values, repeatableInstances };
}
