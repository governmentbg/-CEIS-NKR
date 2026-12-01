"use client";

import { useCallback, useMemo, useRef, useState } from "react";

import {
    allocateInstanceIdentifiers,
    answerKey,
    clearHiddenAnswers,
    clearReferencesToRemovedInstances,
    type PublicationFormAnswers,
    type PublicationFormAnswerValue,
    type PublicationFormBoundFieldSource,
    type PublicationFormNode,
    type PublicationFormSchema,
    type PublicationFormSection,
} from "@/building-blocks/publication-forms-shared/domain";
import {
    removeRepeatableInstance,
    repeatableInstanceKey,
    setAnswerValue,
    setRepeatableInstanceCount,
} from "./publication-form-context";

type UsePublicationFormAnswersOptions = {
    readonly schema: PublicationFormSchema;
    readonly initialAnswers: PublicationFormAnswers;
    readonly nodes: Readonly<Record<string, PublicationFormNode>>;
    readonly presetValues: Readonly<Record<string, string>>;
    readonly readOnlyNodeKeys: ReadonlySet<string>;
    readonly boundFieldSources: Readonly<
        Partial<Record<string, PublicationFormBoundFieldSource>>
    >;
    readonly disabled: boolean;
    readonly onAnswersChangeAction?: (answers: PublicationFormAnswers) => void;
};

function collectCascadeDependents(
    nodes: Readonly<Record<string, PublicationFormNode>>,
): ReadonlyMap<string, readonly string[]> {
    const dependents = new Map<string, string[]>();

    for (const node of Object.values(nodes)) {
        const parentId = node.nomenclature?.cascadeFromNodeId;

        if (parentId !== undefined) {
            dependents.set(parentId, [
                ...(dependents.get(parentId) ?? []),
                node.id,
            ]);
        }
    }

    return dependents;
}

function toValues(value: PublicationFormAnswerValue | undefined): string[] {
    if (Array.isArray(value)) {
        return value;
    }

    return value ? [value] : [];
}

function isSameAnswer(
    left: PublicationFormAnswerValue | undefined,
    right: PublicationFormAnswerValue | undefined,
): boolean {
    const leftValues = toValues(left);
    const rightValues = toValues(right);

    return (
        leftValues.length === rightValues.length &&
        leftValues.every((value, index) => value === rightValues[index])
    );
}

// A cascaded answer was picked from the options its parent narrowed to, so a
// changed parent would leave it naming a municipality or settlement of another
// district; it is cleared, and its own dependents with it, in the same row.
function clearCascadeDependents(
    dependents: ReadonlyMap<string, readonly string[]>,
    answers: PublicationFormAnswers,
    nodeId: string,
    instancePath: string,
): PublicationFormAnswers {
    let cleared = answers;

    for (const dependentId of dependents.get(nodeId) ?? []) {
        if (
            toValues(cleared.values[answerKey(dependentId, instancePath)])
                .length > 0
        ) {
            cleared = setAnswerValue(cleared, dependentId, instancePath, "");
        }

        cleared = clearCascadeDependents(
            dependents,
            cleared,
            dependentId,
            instancePath,
        );
    }

    return cleared;
}

function setValueAndClearCascade(
    dependents: ReadonlyMap<string, readonly string[]>,
    previous: PublicationFormAnswers,
    nodeId: string,
    instancePath: string,
    value: PublicationFormAnswerValue,
): PublicationFormAnswers {
    const next = setAnswerValue(previous, nodeId, instancePath, value);

    return isSameAnswer(previous.values[answerKey(nodeId, instancePath)], value)
        ? next
        : clearCascadeDependents(dependents, next, nodeId, instancePath);
}

export function usePublicationFormAnswers({
    schema,
    initialAnswers,
    nodes,
    presetValues,
    readOnlyNodeKeys,
    boundFieldSources,
    disabled,
    onAnswersChangeAction: onAnswersChange,
}: UsePublicationFormAnswersOptions) {
    const [answers, setAnswers] = useState(initialAnswers);
    const [syncedInitialAnswers, setSyncedInitialAnswers] =
        useState(initialAnswers);

    // Refreshed server data (e.g. after router.refresh) must replace local
    // answers, otherwise edits made before the refresh linger as stale state.
    if (syncedInitialAnswers !== initialAnswers) {
        setSyncedInitialAnswers(initialAnswers);
        setAnswers(initialAnswers);
    }

    // Getters read the freshest answers without being recreated on every edit,
    // so the action callbacks below stay identity-stable and memoized fields do
    // not re-render when an unrelated field changes.
    const answersRef = useRef(answers);
    answersRef.current = answers;

    const onAnswersChangeRef = useRef(onAnswersChange);
    onAnswersChangeRef.current = onAnswersChange;

    const applyChange = useCallback(
        (
            update: (
                previous: PublicationFormAnswers,
            ) => PublicationFormAnswers,
        ) => {
            const next = update(answersRef.current);
            answersRef.current = next;
            setAnswers(next);
            onAnswersChangeRef.current?.(next);
        },
        [],
    );

    const getValue = useCallback(
        (nodeId: string, instancePath: string) =>
            answersRef.current.values[answerKey(nodeId, instancePath)],
        [],
    );

    const cascadeDependents = useMemo(
        () => collectCascadeDependents(nodes),
        [nodes],
    );

    const setValue = useCallback(
        (
            nodeId: string,
            instancePath: string,
            value: PublicationFormAnswerValue,
        ) =>
            applyChange((previous) =>
                setValueAndClearCascade(
                    cascadeDependents,
                    previous,
                    nodeId,
                    instancePath,
                    value,
                ),
            ),
        [applyChange, cascadeDependents],
    );

    const getInstanceCount = useCallback(
        (sectionId: string, instancePath: string) =>
            answersRef.current.repeatableInstances[
                repeatableInstanceKey(sectionId, instancePath)
            ] ?? 0,
        [],
    );

    // A new row is given its technical identifier as it appears, so the reference
    // dropdowns offer the right one immediately.
    const setInstanceCount = useCallback(
        (
            section: PublicationFormSection,
            instancePath: string,
            count: number,
        ) =>
            applyChange((previous) =>
                allocateInstanceIdentifiers(
                    schema,
                    section,
                    setRepeatableInstanceCount(
                        previous,
                        section.id,
                        instancePath,
                        count,
                    ),
                    instancePath,
                    count,
                ),
            ),
        [applyChange, schema],
    );

    // The identifier is an answer of the row, so it travels with the row when the
    // rows after a removed one shift down. The removed row's own identifier goes
    // with it, and the references that named it are cleared rather than left to
    // be inherited by whichever row is issued that sequence next.
    const removeInstance = useCallback(
        (
            section: PublicationFormSection,
            instancePath: string,
            index: number,
        ) =>
            applyChange((previous) =>
                clearReferencesToRemovedInstances(
                    schema,
                    previous,
                    removeRepeatableInstance(
                        previous,
                        section,
                        nodes,
                        instancePath,
                        index,
                    ),
                ),
            ),
        [applyChange, nodes, schema],
    );

    // What decides which fields are shown, required or flagged. The stored
    // answers stay as they are, so a field hidden by mistake comes back with
    // its value when the gate is reopened.
    const visibleAnswers = useMemo(
        () => clearHiddenAnswers(schema, answers),
        [schema, answers],
    );

    const state = useMemo(
        () => ({
            formKey: schema.formKey,
            answers: visibleAnswers,
            presetValues,
            readOnlyNodeKeys,
            boundFieldSources,
            disabled,
            getValue,
            setValue,
            getInstanceCount,
            setInstanceCount,
            removeInstance,
        }),
        [
            schema.formKey,
            visibleAnswers,
            presetValues,
            readOnlyNodeKeys,
            boundFieldSources,
            disabled,
            getValue,
            setValue,
            getInstanceCount,
            setInstanceCount,
            removeInstance,
        ],
    );

    return { answers: visibleAnswers, state };
}
