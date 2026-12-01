"use client";

import { useCallback, useMemo } from "react";

import {
    answerKey,
    buildReferenceOptions,
    createVisibilityContext,
    isInternalOnlyPublicationFormKey,
    isOptionVisible,
    type PublicationFormAnswerValue,
    type PublicationFormNode,
    resolveNomenclatureOptions,
} from "@/building-blocks/publication-forms-shared/domain";
import {
    getFieldComponent,
    type PublicationFormFieldProps,
} from "./field-type-registry";
import { usePublicationFormState } from "./publication-form-context";
import { isNodeRequired, isNodeVisible } from "./use-form-visibility";

interface PublicationFormNodeProps {
    readonly node: PublicationFormNode;
    readonly instancePath: string;
}

function firstValue(value: PublicationFormAnswerValue | undefined): string {
    if (Array.isArray(value)) {
        return value[0] ?? "";
    }

    return value ?? "";
}

export function PublicationFormNodeField({
    node: schemaNode,
    instancePath,
}: PublicationFormNodeProps) {
    const {
        formKey,
        answers,
        boundFieldSources,
        presetValues,
        readOnlyNodeKeys,
        disabled,
        getValue,
        setValue,
    } = usePublicationFormState();
    const nodeKey = answerKey(schemaNode.id, instancePath);

    // A node is read-only either everywhere (the schema says so) or only in the
    // rows the app filled, which is what the answer keys record.
    const node = useMemo(
        () =>
            schemaNode.readOnly || !readOnlyNodeKeys.has(nodeKey)
                ? schemaNode
                : { ...schemaNode, readOnly: true },
        [schemaNode, readOnlyNodeKeys, nodeKey],
    );

    const currencyNodeId = node.currency?.nodeId;
    const unitNodeId = node.unit?.nodeId;

    const onChange = useCallback(
        (value: PublicationFormAnswerValue) =>
            setValue(node.id, instancePath, value),
        [setValue, node.id, instancePath],
    );

    const onCurrencyChange = useCallback(
        (value: string) => {
            if (currencyNodeId) {
                setValue(currencyNodeId, instancePath, value);
            }
        },
        [setValue, currencyNodeId, instancePath],
    );

    const onUnitChange = useCallback(
        (value: string) => {
            if (unitNodeId) {
                setValue(unitNodeId, instancePath, value);
            }
        },
        [setValue, unitNodeId, instancePath],
    );

    const cascadeNodeId = node.nomenclature?.cascadeFromNodeId;
    const cascadeValue = cascadeNodeId
        ? firstValue(getValue(cascadeNodeId, instancePath))
        : "";

    // Nomenclature-backed fields read a shared nomenclature, narrowed by the
    // cascade source at the same instance path — never by the other answers, so
    // a ~9,400-entry list is not re-narrowed on every keystroke elsewhere in the
    // form.
    const nomenclatureOptions = useMemo(
        () =>
            node.nomenclature
                ? resolveNomenclatureOptions(node.nomenclature, cascadeValue)
                : undefined,
        [node.nomenclature, cascadeValue],
    );

    // Reference fields (e.g. "Buyer Technical Identifier Reference") take their
    // options from the entities entered elsewhere in the form, recomputed as the
    // author adds them.
    const referenceOptions = useMemo(
        () =>
            node.referenceOptions
                ? buildReferenceOptions(node.referenceOptions, answers)
                : undefined,
        [node.referenceOptions, answers],
    );

    const offeredOptions = useMemo(() => {
        if (
            !node.options?.some(
                (option) => option.visibleWhen || option.printOnly,
            )
        ) {
            return undefined;
        }

        const context = createVisibilityContext(answers, presetValues);

        return node.options.filter((option) =>
            isOptionVisible(option, context, instancePath),
        );
    }, [node.options, answers, presetValues, instancePath]);

    const renderNode = useMemo<PublicationFormFieldProps["node"]>(() => {
        const options =
            nomenclatureOptions ?? referenceOptions ?? offeredOptions;
        const boundFieldSource = boundFieldSources[nodeKey];
        const boundFieldUsesFormTerm =
            isInternalOnlyPublicationFormKey(formKey);

        return options || boundFieldSource
            ? {
                  ...node,
                  options: options ?? node.options,
                  boundFieldSource,
                  boundFieldUsesFormTerm,
              }
            : node;
    }, [
        node,
        nomenclatureOptions,
        referenceOptions,
        offeredOptions,
        boundFieldSources,
        nodeKey,
        formKey,
    ]);

    if (
        node.hidden ||
        !isNodeVisible(node, answers, instancePath, presetValues)
    ) {
        return null;
    }

    const FieldComponent = getFieldComponent(renderNode.fieldType);

    return (
        <FieldComponent
            node={renderNode}
            name={nodeKey}
            value={getValue(node.id, instancePath)}
            disabled={disabled}
            isRequired={isNodeRequired(
                node,
                answers,
                instancePath,
                presetValues,
            )}
            onChange={onChange}
            currencyValue={
                currencyNodeId
                    ? firstValue(getValue(currencyNodeId, instancePath))
                    : undefined
            }
            onCurrencyChange={currencyNodeId ? onCurrencyChange : undefined}
            unitValue={
                unitNodeId
                    ? firstValue(getValue(unitNodeId, instancePath))
                    : undefined
            }
            onUnitChange={unitNodeId ? onUnitChange : undefined}
        />
    );
}
