import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
    answerKey,
    BgPublicationFormKey,
    type PublicationFormAnswers,
    type PublicationFormSchema,
} from "@/building-blocks/publication-forms-shared/domain";
import { usePublicationFormAnswers } from "../../use-publication-form-answers";

const providerVersion = "v1";
const nodeId = "otherRelevantInformation";
const sectionId = "1";

function schema(): PublicationFormSchema {
    return {
        formKey: BgPublicationFormKey.ProcedureOpeningNotice,
        providerVersion,
        sections: [
            {
                id: sectionId,
                label: "Section",
                repeatable: true,
                children: [{ kind: "node", nodeId }],
            },
        ],
        nodes: {
            [nodeId]: {
                id: nodeId,
                fieldType: "text",
                label: "Other information",
                repeatable: false,
                readOnly: false,
                constraints: {},
            },
        },
    };
}

function emptyAnswers(): PublicationFormAnswers {
    return {
        formKey: BgPublicationFormKey.ProcedureOpeningNotice,
        providerVersion,
        repeatableInstances: {},
        values: {},
    };
}

function renderAnswers(
    initialAnswers: PublicationFormAnswers,
    onAnswersChangeAction?: (answers: PublicationFormAnswers) => void,
) {
    const currentSchema = schema();
    return renderHook(
        (props: { readonly initial: PublicationFormAnswers }) =>
            usePublicationFormAnswers({
                schema: currentSchema,
                initialAnswers: props.initial,
                nodes: currentSchema.nodes,
                presetValues: {},
                readOnlyNodeKeys: new Set(),
                boundFieldSources: {},
                disabled: false,
                onAnswersChangeAction,
            }),
        { initialProps: { initial: initialAnswers } },
    );
}

describe("usePublicationFormAnswers", () => {
    describe("success", () => {
        it("stores a changed value and reports the new answers to the change handler", () => {
            // Arrange
            const onAnswersChange = vi.fn();
            const { result } = renderAnswers(emptyAnswers(), onAnswersChange);

            // Act
            act(() => {
                result.current.state.setValue(nodeId, "", "typed value");
            });

            // Assert
            expect(result.current.state.getValue(nodeId, "")).toBe(
                "typed value",
            );
            expect(result.current.answers.values[answerKey(nodeId, "")]).toBe(
                "typed value",
            );
            expect(onAnswersChange).toHaveBeenCalledTimes(1);
            expect(onAnswersChange.mock.calls[0]?.[0].values).toEqual({
                [answerKey(nodeId, "")]: "typed value",
            });
        });

        it("reports no instances until a count is set, then the count it was set to", () => {
            // Arrange
            const { result } = renderAnswers(emptyAnswers());
            const section = schema().sections[0];
            if (!section) {
                throw new Error("Expected the test schema to hold a section");
            }

            // Act
            const initialCount = result.current.state.getInstanceCount(
                sectionId,
                "",
            );
            act(() => {
                result.current.state.setInstanceCount(section, "", 2);
            });

            // Assert
            expect(initialCount).toBe(0);
            expect(result.current.state.getInstanceCount(sectionId, "")).toBe(
                2,
            );
        });

        it("removes a repeatable instance and lowers its count", () => {
            // Arrange
            const { result } = renderAnswers(emptyAnswers());
            const section = schema().sections[0];
            if (!section) {
                throw new Error("Expected the test schema to hold a section");
            }
            act(() => {
                result.current.state.setInstanceCount(section, "", 2);
            });

            // Act
            act(() => {
                result.current.state.removeInstance(section, "", 0);
            });

            // Assert
            expect(result.current.state.getInstanceCount(sectionId, "")).toBe(
                1,
            );
        });

        it("adopts newly supplied initial answers in place of its current ones", () => {
            // Arrange
            const { result, rerender } = renderAnswers(emptyAnswers());
            act(() => {
                result.current.state.setValue(nodeId, "", "unsaved");
            });
            const refreshed: PublicationFormAnswers = {
                ...emptyAnswers(),
                values: { [answerKey(nodeId, "")]: "saved on the server" },
            };

            // Act
            rerender({ initial: refreshed });

            // Assert
            expect(result.current.state.getValue(nodeId, "")).toBe(
                "saved on the server",
            );
        });
    });
});

const districtNodeId = "locations.district";
const municipalityNodeId = "locations.municipality";
const settlementNodeId = "locations.settlement";
const firstRow = "0.0";
const secondRow = "0.1";

function cascadeSchema(): PublicationFormSchema {
    const comboboxNode = (
        id: string,
        nomenclature: PublicationFormSchema["nodes"][string]["nomenclature"],
    ) => ({
        id,
        fieldType: "combobox" as const,
        label: id,
        repeatable: true,
        readOnly: false,
        nomenclature,
    });

    return {
        formKey: BgPublicationFormKey.ProcedureOpeningNotice,
        providerVersion,
        sections: [
            {
                id: "locations",
                label: "Locations",
                repeatable: true,
                children: [
                    { kind: "node", nodeId: districtNodeId },
                    { kind: "node", nodeId: municipalityNodeId },
                    { kind: "node", nodeId: settlementNodeId },
                ],
            },
        ],
        nodes: {
            [districtNodeId]: comboboxNode(districtNodeId, {
                source: "district",
            }),
            [municipalityNodeId]: comboboxNode(municipalityNodeId, {
                source: "municipality",
                cascadeFromNodeId: districtNodeId,
            }),
            [settlementNodeId]: comboboxNode(settlementNodeId, {
                source: "settlement",
                cascadeFromNodeId: municipalityNodeId,
            }),
        },
    };
}

function filledRow(instancePath: string): Record<string, string> {
    return {
        [answerKey(districtNodeId, instancePath)]: "BGS",
        [answerKey(municipalityNodeId, instancePath)]: "BGS01",
        [answerKey(settlementNodeId, instancePath)]: "aytos",
    };
}

function renderCascade() {
    const currentSchema = cascadeSchema();
    const initialAnswers: PublicationFormAnswers = {
        ...emptyAnswers(),
        values: { ...filledRow(firstRow), ...filledRow(secondRow) },
        repeatableInstances: { "locations#0": 2 },
    };
    const readOnlyNodeKeys = new Set<string>();

    return renderHook(() =>
        usePublicationFormAnswers({
            schema: currentSchema,
            initialAnswers,
            nodes: currentSchema.nodes,
            presetValues: {},
            readOnlyNodeKeys,
            boundFieldSources: {},
            disabled: false,
        }),
    );
}

describe("usePublicationFormAnswers cascades", () => {
    describe("success", () => {
        it("clears the municipality and the settlement of the row whose district changes, leaving other rows as they are", () => {
            // Arrange
            const { result } = renderCascade();

            // Act
            act(() => {
                result.current.state.setValue(districtNodeId, firstRow, "VAR");
            });

            // Assert
            const { getValue } = result.current.state;
            expect(getValue(districtNodeId, firstRow)).toBe("VAR");
            expect(getValue(municipalityNodeId, firstRow)).toBe("");
            expect(getValue(settlementNodeId, firstRow)).toBe("");
            expect(getValue(municipalityNodeId, secondRow)).toBe("BGS01");
            expect(getValue(settlementNodeId, secondRow)).toBe("aytos");
        });

        it("clears only the settlement when the municipality changes", () => {
            // Arrange
            const { result } = renderCascade();

            // Act
            act(() => {
                result.current.state.setValue(
                    municipalityNodeId,
                    firstRow,
                    "BGS04",
                );
            });

            // Assert
            const { getValue } = result.current.state;
            expect(getValue(districtNodeId, firstRow)).toBe("BGS");
            expect(getValue(municipalityNodeId, firstRow)).toBe("BGS04");
            expect(getValue(settlementNodeId, firstRow)).toBe("");
        });

        it("keeps the dependents when the district is picked again unchanged", () => {
            // Arrange
            const { result } = renderCascade();

            // Act
            act(() => {
                result.current.state.setValue(districtNodeId, firstRow, "BGS");
            });

            // Assert
            const { getValue } = result.current.state;
            expect(getValue(municipalityNodeId, firstRow)).toBe("BGS01");
            expect(getValue(settlementNodeId, firstRow)).toBe("aytos");
        });
    });
});

const gateNodeId = "access.full";
const optionNodeId = "access.additionalUrlSelected";
const optionDetailNodeId = "access.additionalUrl";
const rootPath = "0";
const checked = "true";
const additionalUrl = "https://varna.bg/concessions";

function gatedSchema(): PublicationFormSchema {
    const node = (
        id: string,
        visibleWhenChecked?: string,
    ): PublicationFormSchema["nodes"][string] => ({
        id,
        fieldType: "checkbox",
        label: id,
        repeatable: false,
        readOnly: false,
        ...(visibleWhenChecked
            ? {
                  constraints: {
                      visibleWhen: {
                          op: "eq",
                          field: { id: visibleWhenChecked, absolute: false },
                          value: checked,
                      },
                  },
              }
            : {}),
    });

    return {
        formKey: BgPublicationFormKey.ProcedureOpeningNotice,
        providerVersion,
        sections: [
            {
                id: "access",
                label: "Access",
                repeatable: false,
                children: [
                    { kind: "node", nodeId: gateNodeId },
                    { kind: "node", nodeId: optionNodeId },
                    { kind: "node", nodeId: optionDetailNodeId },
                ],
            },
        ],
        nodes: {
            [gateNodeId]: node(gateNodeId),
            [optionNodeId]: node(optionNodeId, gateNodeId),
            [optionDetailNodeId]: node(optionDetailNodeId, optionNodeId),
        },
    };
}

function renderGated(
    onAnswersChangeAction?: (answers: PublicationFormAnswers) => void,
) {
    const currentSchema = gatedSchema();
    const initialAnswers: PublicationFormAnswers = {
        ...emptyAnswers(),
        values: {
            [answerKey(gateNodeId, rootPath)]: checked,
            [answerKey(optionNodeId, rootPath)]: checked,
            [answerKey(optionDetailNodeId, rootPath)]: additionalUrl,
        },
    };
    const readOnlyNodeKeys = new Set<string>();

    return renderHook(() =>
        usePublicationFormAnswers({
            schema: currentSchema,
            initialAnswers,
            nodes: currentSchema.nodes,
            presetValues: {},
            readOnlyNodeKeys,
            boundFieldSources: {},
            disabled: false,
            onAnswersChangeAction,
        }),
    );
}

describe("usePublicationFormAnswers hidden answers", () => {
    describe("success", () => {
        it("evaluates the form without the answers behind a gate the author closed", () => {
            // Arrange
            const { result } = renderGated();

            // Act
            act(() => {
                result.current.state.setValue(gateNodeId, rootPath, "");
            });

            // Assert
            expect(result.current.answers.values).toEqual({
                [answerKey(gateNodeId, rootPath)]: "",
            });
            expect(result.current.state.answers).toBe(result.current.answers);
        });

        it("keeps the hidden answers in the draft and brings them back when the gate reopens", () => {
            // Arrange
            const onAnswersChange = vi.fn();
            const { result } = renderGated(onAnswersChange);

            // Act
            act(() => {
                result.current.state.setValue(gateNodeId, rootPath, "");
            });
            const savedWhileClosed = onAnswersChange.mock.calls[0]?.[0].values;
            act(() => {
                result.current.state.setValue(gateNodeId, rootPath, checked);
            });

            // Assert
            expect(savedWhileClosed).toEqual({
                [answerKey(gateNodeId, rootPath)]: "",
                [answerKey(optionNodeId, rootPath)]: checked,
                [answerKey(optionDetailNodeId, rootPath)]: additionalUrl,
            });
            expect(result.current.answers.values).toEqual({
                [answerKey(gateNodeId, rootPath)]: checked,
                [answerKey(optionNodeId, rootPath)]: checked,
                [answerKey(optionDetailNodeId, rootPath)]: additionalUrl,
            });
        });
    });
});
