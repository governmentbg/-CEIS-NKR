import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    applyAppOwnedAnswers,
    applyCorrigendumChangeAnswers,
    applyReadOnlyOverlay,
    collectBoundFieldSources,
    collectReadOnlyNodeKeys,
    collectReadOnlyRelease,
    collectSectionLockingBindings,
    computeBoundValues,
    getActiveFormBindings,
    getFormBindings,
    getFormReadOnlyNodeIds,
    mergeBoundValues,
} from "../../application/bindings/form-bindings";
import { bgProvider } from "../../application/providers/bg/bg-provider";
import {
    answerKey,
    type PublicationFormAnswers,
    type PublicationFormBindingResolver,
    type PublicationFormFieldBinding,
    type PublicationFormRepeatableBinding,
    type PublicationFormSchema,
    type PublicationFormSection,
    releaseReadOnly,
    repeatableInstanceKey,
} from "../../domain";
import { BgPublicationFormKey } from "../../domain/bg-form-keys";
import { TedPublicationFormKey } from "../../domain/ted-form-keys";

const titleNodeId = "BT-21-Procedure";
const valueNodeId = "BT-27-Procedure";
const unboundNodeId = "BT-22-Procedure";
const currencyNodeId = "BT-27-Procedure-Currency";
const additionalCpvNodeId = "BT-263-Procedure";
const classificationTypeNodeId = "BT-26(a)-Procedure";
const additionalCpvSectionId = "GR-Procedure-Scope-AdditionalClassification";
const titleKey = answerKey(titleNodeId);
const valueKey = answerKey(valueNodeId);
const currencyKey = answerKey(currencyNodeId);

const bindings: readonly PublicationFormFieldBinding[] = [
    { nodeKey: titleKey, sourceId: "procedure.concessionName" },
    { nodeKey: valueKey, sourceId: "procedure.estimatedValueEur" },
];

const constantBinding: PublicationFormFieldBinding = {
    nodeKey: currencyKey,
    constant: "EUR",
};

const reservedNodeId = "isReservedConcession";
const reservedSourceId = "procedure.isReservedConcessionCode";
const reservedBinding: PublicationFormFieldBinding = {
    nodeKey: answerKey(reservedNodeId),
    sourceId: reservedSourceId,
};
const conditionalConstant = "true";
const conditionalConstantKey = answerKey(
    "participationConditions.disabledWorkersRequirement",
);
const conditionalConstantBinding: PublicationFormFieldBinding = {
    nodeKey: conditionalConstantKey,
    constant: conditionalConstant,
    appliesWhen: {
        op: "eq",
        field: { id: reservedNodeId, absolute: false },
        value: "yes",
    },
};
const omitWhenEmptyBinding: PublicationFormFieldBinding = {
    nodeKey: valueKey,
    sourceId: "procedure.estimatedValueEur",
    omitWhenEmpty: true,
};

const repeatableBinding: PublicationFormRepeatableBinding = {
    sectionId: additionalCpvSectionId,
    parentInstancePath: "0",
    nodeId: additionalCpvNodeId,
    sourceId: "procedure.cpvAdditional",
    constants: { [classificationTypeNodeId]: "cpv" },
};

const placeSectionId = "GR-Lot-PlaceOfPerformance";
const placeParentInstancePath = "0.0";
const settlementNodeId = "BT-5131-Lot";
const nutsNodeId = "BT-5071-Lot";
const placeSettlementBinding: PublicationFormRepeatableBinding = {
    sectionId: placeSectionId,
    parentInstancePath: placeParentInstancePath,
    nodeId: settlementNodeId,
    sourceId: "concession.placeSettlementNames",
};
const placeNutsBinding: PublicationFormRepeatableBinding = {
    sectionId: placeSectionId,
    parentInstancePath: placeParentInstancePath,
    nodeId: nutsNodeId,
    sourceId: "concession.placeNutsLvl3Codes",
    omitWhenEmpty: true,
};

const activeBindingsFormKey = "bg:binding-engine-test-form";
const unboundSourceId = "concession.contractValueEur";
const blankTolerantSourceId = "original.contractValueEur";
const repeatableBlankTolerantSourceId = "original.additionalCpvCodes";
const sharedNodeUnboundSourceId = "concession.mainCpvCode";
const blankTolerantNodeId = "BT-24-Procedure";
const sharedNodeId = "BT-262-Procedure";
const providerLockedNodeId = "BT-25-Procedure";
const lockedTitleBinding = {
    nodeKey: titleKey,
    sourceId: "concession.concessionName",
} satisfies PublicationFormFieldBinding;
const unboundValueBinding: PublicationFormFieldBinding = {
    nodeKey: valueKey,
    sourceId: unboundSourceId,
};
const blankTolerantBinding: PublicationFormFieldBinding = {
    nodeKey: answerKey(blankTolerantNodeId),
    sourceId: blankTolerantSourceId,
};
const sharedNodeUnboundRowBinding: PublicationFormFieldBinding = {
    nodeKey: answerKey(sharedNodeId, "0.0"),
    sourceId: sharedNodeUnboundSourceId,
};
const sharedNodeLockedRowBinding: PublicationFormFieldBinding = {
    nodeKey: answerKey(sharedNodeId, "0.1"),
    sourceId: "original.mainCpvCode",
};
const blankTolerantRepeatableBinding: PublicationFormRepeatableBinding = {
    ...repeatableBinding,
    sourceId: repeatableBlankTolerantSourceId,
};
const activeBindingsDefinition: readonly PublicationFormFieldBinding[] = [
    lockedTitleBinding,
    unboundValueBinding,
    constantBinding,
    blankTolerantBinding,
    sharedNodeUnboundRowBinding,
    sharedNodeLockedRowBinding,
    blankTolerantRepeatableBinding,
];
const activeBindingsReadOnlyNodeIds: readonly string[] = [
    titleNodeId,
    valueNodeId,
    blankTolerantNodeId,
    sharedNodeId,
    additionalCpvNodeId,
    providerLockedNodeId,
];

function stubActiveBindingsDefinition(): void {
    vi.spyOn(bgProvider, "listBindings").mockReturnValue(
        activeBindingsDefinition,
    );
    vi.spyOn(bgProvider, "listReadOnlyNodeIds").mockReturnValue(
        activeBindingsReadOnlyNodeIds,
    );
}

function buildSchema(): PublicationFormSchema {
    return {
        formKey: TedPublicationFormKey.ConcessionNotice,
        providerVersion: "1.14.0",
        sections: [
            {
                id: "GR-Root",
                label: "Root",
                repeatable: false,
                children: [
                    { kind: "node", nodeId: titleNodeId },
                    { kind: "node", nodeId: valueNodeId },
                    { kind: "node", nodeId: unboundNodeId },
                    {
                        kind: "section",
                        section: {
                            id: additionalCpvSectionId,
                            label: "Additional Classification",
                            repeatable: true,
                            children: [
                                {
                                    kind: "node",
                                    nodeId: classificationTypeNodeId,
                                },
                                { kind: "node", nodeId: additionalCpvNodeId },
                            ],
                        },
                    },
                ],
            },
        ],
        nodes: {
            [titleNodeId]: {
                id: titleNodeId,
                fieldType: "textarea",
                label: "Title",
                repeatable: false,
                readOnly: false,
            },
            [valueNodeId]: {
                id: valueNodeId,
                fieldType: "text",
                label: "Estimated Value",
                repeatable: false,
                readOnly: false,
            },
            [unboundNodeId]: {
                id: unboundNodeId,
                fieldType: "text",
                label: "Internal Identifier",
                repeatable: false,
                readOnly: false,
            },
            [additionalCpvNodeId]: {
                id: additionalCpvNodeId,
                fieldType: "combobox",
                label: "Additional Classification Code",
                repeatable: false,
                readOnly: false,
            },
            [classificationTypeNodeId]: {
                id: classificationTypeNodeId,
                fieldType: "select",
                label: "Classification Type",
                repeatable: false,
                readOnly: false,
            },
        },
    };
}

function buildSchemaWithBlankTolerantNode(): PublicationFormSchema {
    const schema = buildSchema();

    return {
        ...schema,
        nodes: {
            ...schema.nodes,
            [blankTolerantNodeId]: {
                id: blankTolerantNodeId,
                fieldType: "text",
                label: "Previous Value",
                repeatable: false,
                readOnly: false,
            },
        },
    };
}

// The schema as the definition compiles it: every bound node and the bound
// repeatable section already marked read-only.
function buildCompiledSchemaWithBlankTolerantNode(): PublicationFormSchema {
    const schema = buildSchemaWithBlankTolerantNode();
    const compiledReadOnlyNodeIds = new Set([
        titleNodeId,
        valueNodeId,
        blankTolerantNodeId,
        additionalCpvNodeId,
    ]);
    const markSection = (
        section: PublicationFormSection,
    ): PublicationFormSection => ({
        ...section,
        readOnly:
            section.id === additionalCpvSectionId ? true : section.readOnly,
        children: section.children.map((child) =>
            child.kind === "section"
                ? { kind: "section", section: markSection(child.section) }
                : child,
        ),
    });

    return {
        ...schema,
        nodes: Object.fromEntries(
            Object.entries(schema.nodes).map(([nodeId, node]) => [
                nodeId,
                compiledReadOnlyNodeIds.has(nodeId)
                    ? { ...node, readOnly: true }
                    : node,
            ]),
        ),
        sections: schema.sections.map(markSection),
    };
}

function findBoundSection(
    schema: PublicationFormSchema,
): PublicationFormSection | undefined {
    const child = schema.sections[0]?.children.find(
        (candidate) =>
            candidate.kind === "section" &&
            candidate.section.id === additionalCpvSectionId,
    );

    return child?.kind === "section" ? child.section : undefined;
}

function buildAnswers(
    values: PublicationFormAnswers["values"],
    repeatableInstances: PublicationFormAnswers["repeatableInstances"] = {},
): PublicationFormAnswers {
    return {
        formKey: TedPublicationFormKey.ConcessionNotice,
        providerVersion: "1.14.0",
        values,
        repeatableInstances,
    };
}

function resolverReturning(
    resolved: Record<string, string | string[]>,
    sourceSets: Pick<
        PublicationFormBindingResolver,
        "unboundSourceIds" | "blankTolerantSourceIds"
    > = {},
): PublicationFormBindingResolver {
    return {
        ...sourceSets,
        resolve: (sourceIds) => {
            const out: Record<string, string | string[]> = {};
            for (const sourceId of sourceIds) {
                if (sourceId in resolved) {
                    out[sourceId] = resolved[sourceId];
                }
            }

            return Promise.resolve(out);
        },
    };
}

describe("applyReadOnlyOverlay", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe("success", () => {
        // A binding fills one instance, so it locks that answer rather than the
        // node everywhere — the lock travels as read-only answer keys instead.
        it("leaves a bound node editable in the rows the binding does not fill", () => {
            // Arrange
            const schema = buildSchema();

            // Act
            const overlaid = applyReadOnlyOverlay(schema, bindings);

            // Assert
            expect(overlaid.nodes[titleNodeId]?.readOnly).toBe(false);
            expect(overlaid.nodes[valueNodeId]?.readOnly).toBe(false);
            expect(overlaid.nodes[unboundNodeId]?.readOnly).toBe(false);
        });

        it("marks the repeatable-bound section read-only", () => {
            // Arrange
            const schema = buildSchema();

            // Act
            const overlaid = applyReadOnlyOverlay(schema, [repeatableBinding]);

            // Assert
            expect(findBoundSection(overlaid)?.readOnly).toBe(true);
            expect(overlaid.sections[0]?.readOnly).toBeUndefined();
        });

        it("does not mutate the source schema", () => {
            // Arrange
            const schema = buildSchema();

            // Act
            applyReadOnlyOverlay(schema, [...bindings, repeatableBinding]);

            // Assert
            expect(schema.nodes[titleNodeId]?.readOnly).toBe(false);
            expect(findBoundSection(schema)?.readOnly).toBeUndefined();
        });

        it("returns the same schema when there are no bindings", () => {
            // Arrange
            const schema = buildSchema();

            // Act
            const overlaid = applyReadOnlyOverlay(schema, []);

            // Assert
            expect(overlaid).toBe(schema);
        });

        it("marks explicitly listed node ids read-only without a binding", () => {
            // Arrange
            const schema = buildSchema();

            // Act
            const overlaid = applyReadOnlyOverlay(schema, [], [unboundNodeId]);

            // Assert
            expect(overlaid.nodes[unboundNodeId]?.readOnly).toBe(true);
            expect(overlaid.nodes[titleNodeId]?.readOnly).toBe(false);
        });

        it("locks an explicitly listed node while a bound section stays section-locked", () => {
            // Arrange
            const schema = buildSchema();

            // Act
            const overlaid = applyReadOnlyOverlay(
                schema,
                [...bindings, repeatableBinding],
                [unboundNodeId],
            );

            // Assert
            expect(overlaid.nodes[unboundNodeId]?.readOnly).toBe(true);
            expect(overlaid.nodes[titleNodeId]?.readOnly).toBe(false);
            expect(findBoundSection(overlaid)?.readOnly).toBe(true);
        });

        it("leaves the unbound and the blank-tolerant nodes and group editable under the resolver's active bindings", async () => {
            // Arrange
            stubActiveBindingsDefinition();
            const resolver = resolverReturning(
                { [lockedTitleBinding.sourceId]: "Bridge concession" },
                {
                    unboundSourceIds: new Set([unboundSourceId]),
                    blankTolerantSourceIds: new Set([
                        blankTolerantSourceId,
                        repeatableBlankTolerantSourceId,
                    ]),
                },
            );
            const schema = buildCompiledSchemaWithBlankTolerantNode();
            const active = getActiveFormBindings(
                activeBindingsFormKey,
                resolver,
            );
            const boundValues = await computeBoundValues(
                buildAnswers({}),
                active.bindings,
                resolver,
            );

            // Act
            const overlaid = applyReadOnlyOverlay(
                releaseReadOnly(
                    schema,
                    collectReadOnlyRelease(
                        activeBindingsFormKey,
                        active,
                        boundValues,
                        resolver,
                    ),
                ),
                collectSectionLockingBindings(
                    active.bindings,
                    boundValues,
                    resolver,
                ),
                active.readOnlyNodeIds,
            );

            // Assert
            expect(overlaid.nodes[titleNodeId]?.readOnly).toBe(true);
            expect(overlaid.nodes[valueNodeId]?.readOnly).toBe(false);
            expect(overlaid.nodes[blankTolerantNodeId]?.readOnly).toBe(false);
            expect(overlaid.nodes[additionalCpvNodeId]?.readOnly).toBe(false);
            expect(findBoundSection(overlaid)?.readOnly).toBe(false);
        });
    });
});

describe("computeBoundValues", () => {
    describe("success", () => {
        it("maps resolved source values onto their node keys", async () => {
            // Arrange
            const resolver = resolverReturning({
                "procedure.concessionName": "Bridge concession",
                "procedure.estimatedValueEur": "1500000",
            });

            // Act
            const bound = await computeBoundValues(
                buildAnswers({}),
                bindings,
                resolver,
            );

            // Assert
            expect(bound.values[titleKey]).toBe("Bridge concession");
            expect(bound.values[valueKey]).toBe("1500000");
        });

        it("defaults a missing resolved value to an empty string", async () => {
            // Arrange
            const resolver = resolverReturning({
                "procedure.concessionName": "Bridge concession",
            });

            // Act
            const bound = await computeBoundValues(
                buildAnswers({}),
                bindings,
                resolver,
            );

            // Assert
            expect(bound.values[valueKey]).toBe("");
        });

        it("falls back to stored values when no resolver is supplied", async () => {
            // Arrange
            const stored = buildAnswers({
                [titleKey]: "Stored title",
                [valueKey]: "999",
            });

            // Act
            const bound = await computeBoundValues(stored, bindings);

            // Assert
            expect(bound.values[titleKey]).toBe("Stored title");
            expect(bound.values[valueKey]).toBe("999");
        });

        it("applies a constant binding regardless of the resolver", async () => {
            // Arrange
            const resolver = resolverReturning({});

            // Act
            const bound = await computeBoundValues(
                buildAnswers({ [currencyKey]: "BGN" }),
                [constantBinding],
                resolver,
            );

            // Assert
            expect(bound.values[currencyKey]).toBe("EUR");
        });

        it("applies constant bindings when no resolver is supplied", async () => {
            // Act
            const bound = await computeBoundValues(
                buildAnswers({ [currencyKey]: "BGN" }),
                [constantBinding],
            );

            // Assert
            expect(bound.values[currencyKey]).toBe("EUR");
        });

        it("applies a conditional constant once a bound answer meets its condition", async () => {
            // Arrange
            const resolver = resolverReturning({
                [reservedSourceId]: "yes",
            });

            // Act
            const bound = await computeBoundValues(
                buildAnswers({}),
                [reservedBinding, conditionalConstantBinding],
                resolver,
            );

            // Assert
            expect(bound.values[conditionalConstantKey]).toBe(
                conditionalConstant,
            );
        });

        it("clears a conditional constant while its condition is not met", async () => {
            // Arrange
            const resolver = resolverReturning({
                [reservedSourceId]: "no",
            });

            // Act
            const bound = await computeBoundValues(
                buildAnswers({ [conditionalConstantKey]: conditionalConstant }),
                [reservedBinding, conditionalConstantBinding],
                resolver,
            );

            // Assert
            expect(bound.values[conditionalConstantKey]).toBe("");
        });

        it("claims an omit-when-empty binding when the source has a value", async () => {
            // Arrange
            const resolver = resolverReturning({
                "procedure.estimatedValueEur": "1500000",
            });

            // Act
            const bound = await computeBoundValues(
                buildAnswers({ [valueKey]: "Author edit" }),
                [omitWhenEmptyBinding],
                resolver,
            );

            // Assert
            expect(bound.values[valueKey]).toBe("1500000");
        });

        // An omit-when-empty source that is blank cannot be completed at its
        // register source, so the answer stays the author's: unclaimed means
        // unlocked and not overwritten on merge.
        it("leaves an omit-when-empty binding unclaimed when the source is blank", async () => {
            // Arrange
            const resolver = resolverReturning({
                "procedure.estimatedValueEur": "",
            });
            const clientAnswers = buildAnswers({ [valueKey]: "Author value" });

            // Act
            const bound = await computeBoundValues(
                clientAnswers,
                [omitWhenEmptyBinding],
                resolver,
            );
            const enforced = mergeBoundValues(clientAnswers, bound);

            // Assert
            expect(bound.values).not.toHaveProperty(valueKey);
            expect(enforced.values[valueKey]).toBe("Author value");
            expect(
                collectReadOnlyNodeKeys(
                    TedPublicationFormKey.ConcessionNotice,
                    bound,
                ),
            ).not.toContain(valueKey);
        });

        // Without the source, an omit-when-empty answer's provenance is
        // unknowable — it may well be the author's — so it is never re-claimed
        // from stored answers.
        it("skips omit-when-empty bindings when no resolver is supplied", async () => {
            // Arrange
            const stored = buildAnswers({ [valueKey]: "Stored value" });

            // Act
            const bound = await computeBoundValues(stored, [
                omitWhenEmptyBinding,
            ]);

            // Assert
            expect(bound.values).not.toHaveProperty(valueKey);
        });

        it("fans an array source out into per-instance keys with companion constants", async () => {
            // Arrange
            const additionalCpvCodes = ["11111111", "22222222"];
            const resolver = resolverReturning({
                "procedure.cpvAdditional": additionalCpvCodes,
            });

            // Act
            const bound = await computeBoundValues(
                buildAnswers({}),
                [repeatableBinding],
                resolver,
            );

            // Assert
            expect(bound.values[answerKey(additionalCpvNodeId, "0.0")]).toBe(
                additionalCpvCodes[0],
            );
            expect(bound.values[answerKey(additionalCpvNodeId, "0.1")]).toBe(
                additionalCpvCodes[1],
            );
            expect(
                bound.values[answerKey(classificationTypeNodeId, "0.0")],
            ).toBe("cpv");
            expect(
                bound.values[answerKey(classificationTypeNodeId, "0.1")],
            ).toBe("cpv");
            expect(bound.repeatables).toEqual([
                {
                    sectionId: additionalCpvSectionId,
                    parentInstancePath: "0",
                    nodeIds: [additionalCpvNodeId, classificationTypeNodeId],
                    count: additionalCpvCodes.length,
                },
            ]);
        });

        it("returns a zero count and no keys for an empty array source", async () => {
            // Arrange
            const resolver = resolverReturning({
                "procedure.cpvAdditional": [],
            });

            // Act
            const bound = await computeBoundValues(
                buildAnswers({}),
                [repeatableBinding],
                resolver,
            );

            // Assert
            expect(bound.values).toEqual({});
            expect(bound.repeatables[0]?.count).toBe(0);
        });

        it("returns empty values and repeatables when there are no bindings", async () => {
            // Arrange
            const stored = buildAnswers({ [titleKey]: "Stored title" });

            // Act
            const bound = await computeBoundValues(stored, []);

            // Assert
            expect(bound).toEqual({ values: {}, repeatables: [] });
        });

        it("fills a source binding with a blank value when no stored answer exists and no resolver is supplied", async () => {
            // Arrange
            const stored = buildAnswers({});

            // Act
            const bound = await computeBoundValues(stored, [
                { nodeKey: titleKey, sourceId: "procedure.concessionName" },
            ]);

            // Assert
            expect(bound.values[titleKey]).toBe("");
        });

        it("leaves an omit-when-empty source unclaimed when the resolver returns an empty list", async () => {
            // Arrange
            const resolver = resolverReturning({
                "procedure.estimatedValueEur": [],
            });

            // Act
            const bound = await computeBoundValues(
                buildAnswers({}),
                [omitWhenEmptyBinding],
                resolver,
            );

            // Assert
            expect(bound.values).toEqual({});
        });

        it("returns a zero count for a repeatable source the resolver does not return", async () => {
            // Arrange
            const resolver = resolverReturning({});

            // Act
            const bound = await computeBoundValues(
                buildAnswers({}),
                [repeatableBinding],
                resolver,
            );

            // Assert
            expect(bound.values).toEqual({});
            expect(bound.repeatables).toEqual([
                {
                    sectionId: additionalCpvSectionId,
                    parentInstancePath: "0",
                    nodeIds: [additionalCpvNodeId, classificationTypeNodeId],
                    count: 0,
                },
            ]);
        });

        it("ignores stored rows that are not numbered children of the repeatable's parent", async () => {
            // Arrange
            const stored = buildAnswers({
                [answerKey(additionalCpvNodeId, "1.0")]: "33333333",
                [answerKey(additionalCpvNodeId, "0.abc")]: "44444444",
                [answerKey(additionalCpvNodeId, "0.0")]: "11111111",
            });

            // Act
            const bound = await computeBoundValues(stored, [repeatableBinding]);

            // Assert
            expect(bound.values).toEqual({
                [answerKey(additionalCpvNodeId, "0.0")]: "11111111",
            });
            expect(bound.repeatables[0]?.count).toBe(1);
        });

        it("reconstructs stored repeatable rows when no resolver is supplied", async () => {
            // Arrange
            const stored = buildAnswers({
                [answerKey(additionalCpvNodeId, "0.0")]: "11111111",
                [answerKey(classificationTypeNodeId, "0.0")]: "cpv",
                [answerKey(additionalCpvNodeId, "0.1")]: "22222222",
                [answerKey(classificationTypeNodeId, "0.1")]: "cpv",
            });

            // Act
            const bound = await computeBoundValues(stored, [repeatableBinding]);

            // Assert
            expect(bound.values[answerKey(additionalCpvNodeId, "0.0")]).toBe(
                "11111111",
            );
            expect(bound.values[answerKey(additionalCpvNodeId, "0.1")]).toBe(
                "22222222",
            );
            expect(bound.repeatables[0]?.count).toBe(2);
        });

        // A per-row omit-when-empty binding rides the rows the section's other
        // binding fills: a blank item keeps its index so the rows stay aligned,
        // claims nothing for that row, and the binding never sizes the group.
        it("claims only the rows an omit-when-empty repeatable source fills, keeping the rows aligned", async () => {
            // Arrange
            const settlementNames = ["Варна", "Бяла"];
            const level3NutsCode = "BG331";
            const resolver = resolverReturning({
                "concession.placeSettlementNames": settlementNames,
                "concession.placeNutsLvl3Codes": ["", level3NutsCode],
            });

            // Act
            const bound = await computeBoundValues(
                buildAnswers({}),
                [placeSettlementBinding, placeNutsBinding],
                resolver,
            );
            const readOnlyKeys = collectReadOnlyNodeKeys(
                TedPublicationFormKey.ConcessionAwardNotice,
                bound,
            );

            // Assert
            expect(bound.values).toEqual({
                [answerKey(settlementNodeId, "0.0.0")]: settlementNames[0],
                [answerKey(settlementNodeId, "0.0.1")]: settlementNames[1],
                [answerKey(nutsNodeId, "0.0.1")]: level3NutsCode,
            });
            expect(bound.repeatables).toEqual([
                {
                    sectionId: placeSectionId,
                    parentInstancePath: placeParentInstancePath,
                    nodeIds: [settlementNodeId],
                    count: settlementNames.length,
                },
            ]);
            expect(readOnlyKeys).toContain(answerKey(nutsNodeId, "0.0.1"));
            expect(readOnlyKeys).not.toContain(answerKey(nutsNodeId, "0.0.0"));
        });

        it("leaves an omit-when-empty repeatable node unclaimed when no resolver is supplied", async () => {
            // Arrange
            const settlementName = "Варна";
            const authorNutsCode = "BG331";
            const stored = buildAnswers({
                [answerKey(settlementNodeId, "0.0.0")]: settlementName,
                [answerKey(nutsNodeId, "0.0.0")]: authorNutsCode,
            });

            // Act
            const bound = await computeBoundValues(stored, [
                placeSettlementBinding,
                placeNutsBinding,
            ]);

            // Assert
            expect(bound.values).toEqual({
                [answerKey(settlementNodeId, "0.0.0")]: settlementName,
            });
            expect(bound.repeatables).toHaveLength(1);
            expect(bound.repeatables[0]?.count).toBe(1);
        });

        it("claims no companion constant for a row an omit-when-empty repeatable source left blank", async () => {
            // Arrange
            const countryNodeId = "BT-5141-Lot";
            const country = "BGR";
            const level3NutsCode = "BG331";
            const bindingWithConstant: PublicationFormRepeatableBinding = {
                ...placeNutsBinding,
                constants: { [countryNodeId]: country },
            };
            const resolver = resolverReturning({
                "concession.placeNutsLvl3Codes": ["", level3NutsCode],
            });

            // Act
            const bound = await computeBoundValues(
                buildAnswers({}),
                [bindingWithConstant],
                resolver,
            );

            // Assert
            expect(bound.values).toEqual({
                [answerKey(nutsNodeId, "0.0.1")]: level3NutsCode,
                [answerKey(countryNodeId, "0.0.1")]: country,
            });
        });

        it("leaves a blank-tolerant source unclaimed when it resolves blank", async () => {
            // Arrange
            const resolver = resolverReturning(
                { "procedure.estimatedValueEur": "" },
                {
                    blankTolerantSourceIds: new Set([
                        "procedure.estimatedValueEur",
                    ]),
                },
            );

            // Act
            const bound = await computeBoundValues(
                buildAnswers({ [valueKey]: "Author value" }),
                bindings,
                resolver,
            );

            // Assert
            expect(bound.values).not.toHaveProperty(valueKey);
            expect(bound.values[titleKey]).toBe("");
        });

        it("claims a blank-tolerant source when it resolves a value", async () => {
            // Arrange
            const estimatedValue = "1500000";
            const resolver = resolverReturning(
                { "procedure.estimatedValueEur": estimatedValue },
                {
                    blankTolerantSourceIds: new Set([
                        "procedure.estimatedValueEur",
                    ]),
                },
            );

            // Act
            const bound = await computeBoundValues(
                buildAnswers({ [valueKey]: "Author value" }),
                bindings,
                resolver,
            );

            // Assert
            expect(bound.values[valueKey]).toBe(estimatedValue);
        });

        it("binds no rows and no group for a blank-tolerant repeatable whose items are all blank", async () => {
            // Arrange
            const resolver = resolverReturning(
                { "procedure.cpvAdditional": ["", ""] },
                {
                    blankTolerantSourceIds: new Set([
                        "procedure.cpvAdditional",
                    ]),
                },
            );

            // Act
            const bound = await computeBoundValues(
                buildAnswers({
                    [answerKey(additionalCpvNodeId, "0.0")]: "45000000",
                }),
                [repeatableBinding],
                resolver,
            );

            // Assert
            expect(bound).toEqual({ values: {}, repeatables: [] });
        });

        it("binds and sizes a blank-tolerant repeatable that resolves rows", async () => {
            // Arrange
            const firstCpvCode = "45000000";
            const secondCpvCode = "45100000";
            const resolver = resolverReturning(
                { "procedure.cpvAdditional": [firstCpvCode, secondCpvCode] },
                {
                    blankTolerantSourceIds: new Set([
                        "procedure.cpvAdditional",
                    ]),
                },
            );

            // Act
            const bound = await computeBoundValues(
                buildAnswers({}),
                [repeatableBinding],
                resolver,
            );

            // Assert
            expect(bound.values).toEqual({
                [answerKey(additionalCpvNodeId, "0.0")]: firstCpvCode,
                [answerKey(classificationTypeNodeId, "0.0")]: "cpv",
                [answerKey(additionalCpvNodeId, "0.1")]: secondCpvCode,
                [answerKey(classificationTypeNodeId, "0.1")]: "cpv",
            });
            expect(bound.repeatables).toEqual([
                {
                    sectionId: additionalCpvSectionId,
                    parentInstancePath: "0",
                    nodeIds: [additionalCpvNodeId, classificationTypeNodeId],
                    count: 2,
                },
            ]);
        });
    });
});

describe("mergeBoundValues", () => {
    describe("success", () => {
        it("overwrites client edits to bound keys while preserving other edits", async () => {
            // Arrange
            const resolver = resolverReturning({
                "procedure.concessionName": "System title",
                "procedure.estimatedValueEur": "2000000",
            });
            const clientAnswers = buildAnswers({
                [titleKey]: "Tampered title",
                [answerKey(unboundNodeId)]: "Client edit",
            });
            const bound = await computeBoundValues(
                clientAnswers,
                bindings,
                resolver,
            );

            // Act
            const enforced = mergeBoundValues(clientAnswers, bound);

            // Assert
            expect(enforced.values[titleKey]).toBe("System title");
            expect(enforced.values[valueKey]).toBe("2000000");
            expect(enforced.values[answerKey(unboundNodeId)]).toBe(
                "Client edit",
            );
        });

        it("drops stored repeatable rows beyond the bound count", async () => {
            // Arrange
            const resolver = resolverReturning({
                "procedure.cpvAdditional": ["11111111", "22222222"],
            });
            const stored = buildAnswers({
                [answerKey(additionalCpvNodeId, "0.0")]: "11111111",
                [answerKey(additionalCpvNodeId, "0.1")]: "22222222",
                [answerKey(additionalCpvNodeId, "0.2")]: "33333333",
                [answerKey(classificationTypeNodeId, "0.2")]: "cpv",
            });
            const bound = await computeBoundValues(
                stored,
                [repeatableBinding],
                resolver,
            );

            // Act
            const enforced = mergeBoundValues(stored, bound);

            // Assert
            expect(enforced.values[answerKey(additionalCpvNodeId, "0.1")]).toBe(
                "22222222",
            );
            expect(
                enforced.values[answerKey(additionalCpvNodeId, "0.2")],
            ).toBeUndefined();
            expect(
                enforced.values[answerKey(classificationTypeNodeId, "0.2")],
            ).toBeUndefined();
        });

        it("removes client-added rows from a bound repeatable group", async () => {
            // Arrange
            const resolver = resolverReturning({
                "procedure.cpvAdditional": [],
            });
            const clientAnswers = buildAnswers({
                [answerKey(additionalCpvNodeId, "0.0")]: "99999999",
                [answerKey(unboundNodeId)]: "Client edit",
            });
            const bound = await computeBoundValues(
                clientAnswers,
                [repeatableBinding],
                resolver,
            );

            // Act
            const enforced = mergeBoundValues(clientAnswers, bound);

            // Assert
            expect(
                enforced.values[answerKey(additionalCpvNodeId, "0.0")],
            ).toBeUndefined();
            expect(enforced.values[answerKey(unboundNodeId)]).toBe(
                "Client edit",
            );
        });

        it("keeps the author's answer in a row an omit-when-empty repeatable source left blank", async () => {
            // Arrange
            const authorNutsCode = "BG331";
            const registerNutsCode = "BG332";
            const resolver = resolverReturning({
                "concession.placeSettlementNames": ["Варна", "Бяла"],
                "concession.placeNutsLvl3Codes": ["", registerNutsCode],
            });
            const stored = buildAnswers({
                [answerKey(nutsNodeId, "0.0.0")]: authorNutsCode,
                [answerKey(nutsNodeId, "0.0.1")]: "BG3",
            });
            const bound = await computeBoundValues(
                stored,
                [placeSettlementBinding, placeNutsBinding],
                resolver,
            );

            // Act
            const enforced = mergeBoundValues(stored, bound);

            // Assert
            expect(enforced.values[answerKey(nutsNodeId, "0.0.0")]).toBe(
                authorNutsCode,
            );
            expect(enforced.values[answerKey(nutsNodeId, "0.0.1")]).toBe(
                registerNutsCode,
            );
            expect(
                enforced.repeatableInstances[
                    repeatableInstanceKey(
                        placeSectionId,
                        placeParentInstancePath,
                    )
                ],
            ).toBe(2);
        });

        it("sets the bound section instance count while preserving other sections' counts", async () => {
            // Arrange
            const otherSectionKey = repeatableInstanceKey("GR-Other", "0");
            const resolver = resolverReturning({
                "procedure.cpvAdditional": ["11111111", "22222222"],
            });
            const stored = buildAnswers({}, { [otherSectionKey]: 3 });
            const bound = await computeBoundValues(
                stored,
                [repeatableBinding],
                resolver,
            );

            // Act
            const enforced = mergeBoundValues(stored, bound);

            // Assert
            expect(
                enforced.repeatableInstances[
                    repeatableInstanceKey(additionalCpvSectionId, "0")
                ],
            ).toBe(2);
            expect(enforced.repeatableInstances[otherSectionKey]).toBe(3);
        });
    });
});

describe("getFormBindings", () => {
    describe("success", () => {
        it("returns the subtype-19 bindings for the eForms concession notice", () => {
            // Act
            const resolved = getFormBindings(
                TedPublicationFormKey.ConcessionNotice,
            );

            // Assert
            expect(resolved.length).toBeGreaterThan(0);
            expect(
                resolved.every((binding) =>
                    "constant" in binding
                        ? binding.constant.length > 0
                        : binding.sourceId.startsWith("procedure."),
                ),
            ).toBe(true);
        });

        it("returns no bindings for a form key no provider claims", () => {
            // Act
            const resolved = getFormBindings("unclaimed:form");

            // Assert
            expect(resolved).toEqual([]);
        });

        it("returns no bindings for an unknown form key", () => {
            // Act
            const resolved = getFormBindings("bg:concession-notice");

            // Assert
            expect(resolved).toEqual([]);
        });
    });
});

describe("getActiveFormBindings", () => {
    beforeEach(() => {
        stubActiveBindingsDefinition();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe("success", () => {
        it("returns the definition's bindings and node-wide locks unchanged for a resolver with neither set", () => {
            // Act
            const active = getActiveFormBindings(
                activeBindingsFormKey,
                resolverReturning({}),
            );

            // Assert
            expect(active.bindings).toBe(activeBindingsDefinition);
            expect(active.readOnlyNodeIds).toBe(activeBindingsReadOnlyNodeIds);
            expect(active.releasedNodeIds).toEqual(new Set());
        });

        it("drops an unbound binding and releases the node it alone locked", () => {
            // Arrange
            const resolver = resolverReturning(
                {},
                { unboundSourceIds: new Set([unboundSourceId]) },
            );

            // Act
            const active = getActiveFormBindings(
                activeBindingsFormKey,
                resolver,
            );

            // Assert
            expect(active.bindings).toEqual(
                activeBindingsDefinition.filter(
                    (binding) => binding !== unboundValueBinding,
                ),
            );
            expect(active.bindings).toContain(constantBinding);
            expect(active.readOnlyNodeIds).toEqual(
                activeBindingsReadOnlyNodeIds.filter(
                    (nodeId) => nodeId !== valueNodeId,
                ),
            );
            expect(active.releasedNodeIds).toEqual(new Set([valueNodeId]));
        });

        // Whether a blank-tolerant binding locks is known only once it
        // resolves, so its node leaves the node-wide locks and its answer is
        // locked per key instead.
        it("keeps a blank-tolerant binding but releases its node from the node-wide locks", () => {
            // Arrange
            const resolver = resolverReturning(
                {},
                {
                    blankTolerantSourceIds: new Set([
                        blankTolerantSourceId,
                        repeatableBlankTolerantSourceId,
                    ]),
                },
            );

            // Act
            const active = getActiveFormBindings(
                activeBindingsFormKey,
                resolver,
            );

            // Assert
            expect(active.bindings).toEqual(activeBindingsDefinition);
            expect(active.readOnlyNodeIds).toEqual([
                titleNodeId,
                valueNodeId,
                sharedNodeId,
                providerLockedNodeId,
            ]);
            expect(active.releasedNodeIds).toEqual(
                new Set([blankTolerantNodeId, additionalCpvNodeId]),
            );
        });

        it("keeps a node locked while another active binding still locks it", () => {
            // Arrange
            const resolver = resolverReturning(
                {},
                { unboundSourceIds: new Set([sharedNodeUnboundSourceId]) },
            );

            // Act
            const active = getActiveFormBindings(
                activeBindingsFormKey,
                resolver,
            );

            // Assert
            expect(active.bindings).not.toContain(sharedNodeUnboundRowBinding);
            expect(active.bindings).toContain(sharedNodeLockedRowBinding);
            expect(active.readOnlyNodeIds).toEqual(
                activeBindingsReadOnlyNodeIds,
            );
            expect(active.releasedNodeIds).toEqual(new Set());
        });
    });
});

describe("collectReadOnlyRelease", () => {
    beforeEach(() => {
        stubActiveBindingsDefinition();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe("success", () => {
        it("releases nothing for a resolver with neither set", () => {
            // Arrange
            const resolver = resolverReturning({});
            const active = getActiveFormBindings(
                activeBindingsFormKey,
                resolver,
            );

            // Act
            const release = collectReadOnlyRelease(
                activeBindingsFormKey,
                active,
                { values: {}, repeatables: [] },
                resolver,
            );

            // Assert
            expect(release).toEqual({
                nodeIds: new Set(),
                sectionIds: new Set(),
            });
        });

        it("releases an unbound repeatable's column and its section", () => {
            // Arrange
            const resolver = resolverReturning(
                {},
                {
                    unboundSourceIds: new Set([
                        repeatableBlankTolerantSourceId,
                    ]),
                },
            );
            const active = getActiveFormBindings(
                activeBindingsFormKey,
                resolver,
            );

            // Act
            const release = collectReadOnlyRelease(
                activeBindingsFormKey,
                active,
                { values: {}, repeatables: [] },
                resolver,
            );

            // Assert
            expect(release).toEqual({
                nodeIds: new Set([additionalCpvNodeId]),
                sectionIds: new Set([additionalCpvSectionId]),
            });
        });

        it("releases a blank-tolerant repeatable's section when it bound no rows", async () => {
            // Arrange
            const resolver = resolverReturning(
                { [repeatableBlankTolerantSourceId]: [] },
                {
                    blankTolerantSourceIds: new Set([
                        repeatableBlankTolerantSourceId,
                    ]),
                },
            );
            const active = getActiveFormBindings(
                activeBindingsFormKey,
                resolver,
            );
            const boundValues = await computeBoundValues(
                buildAnswers({}),
                active.bindings,
                resolver,
            );

            // Act
            const release = collectReadOnlyRelease(
                activeBindingsFormKey,
                active,
                boundValues,
                resolver,
            );

            // Assert
            expect(release.sectionIds).toEqual(
                new Set([additionalCpvSectionId]),
            );
        });

        it("keeps a blank-tolerant repeatable's section locked when it bound rows", async () => {
            // Arrange
            const resolver = resolverReturning(
                { [repeatableBlankTolerantSourceId]: ["45000000"] },
                {
                    blankTolerantSourceIds: new Set([
                        repeatableBlankTolerantSourceId,
                    ]),
                },
            );
            const active = getActiveFormBindings(
                activeBindingsFormKey,
                resolver,
            );
            const boundValues = await computeBoundValues(
                buildAnswers({}),
                active.bindings,
                resolver,
            );

            // Act
            const release = collectReadOnlyRelease(
                activeBindingsFormKey,
                active,
                boundValues,
                resolver,
            );

            // Assert
            expect(release).toEqual({
                nodeIds: new Set([additionalCpvNodeId]),
                sectionIds: new Set(),
            });
        });
    });
});

describe("collectSectionLockingBindings", () => {
    describe("success", () => {
        it("returns the bindings unchanged for a resolver without blank-tolerant sources", () => {
            // Arrange
            const sectionBindings = [lockedTitleBinding, repeatableBinding];

            // Act
            const locking = collectSectionLockingBindings(
                sectionBindings,
                { values: {}, repeatables: [] },
                resolverReturning({}),
            );

            // Assert
            expect(locking).toBe(sectionBindings);
        });

        it("drops a blank-tolerant repeatable binding whose group bound no rows", () => {
            // Arrange
            const resolver = resolverReturning(
                {},
                {
                    blankTolerantSourceIds: new Set([
                        blankTolerantSourceId,
                        repeatableBlankTolerantSourceId,
                    ]),
                },
            );

            // Act
            const locking = collectSectionLockingBindings(
                [
                    lockedTitleBinding,
                    blankTolerantBinding,
                    placeSettlementBinding,
                    blankTolerantRepeatableBinding,
                ],
                { values: {}, repeatables: [] },
                resolver,
            );

            // Assert
            expect(locking).toEqual([
                lockedTitleBinding,
                blankTolerantBinding,
                placeSettlementBinding,
            ]);
        });

        it("keeps a blank-tolerant repeatable binding whose group bound rows", async () => {
            // Arrange
            const resolver = resolverReturning(
                { [repeatableBlankTolerantSourceId]: ["45000000"] },
                {
                    blankTolerantSourceIds: new Set([
                        repeatableBlankTolerantSourceId,
                    ]),
                },
            );
            const boundValues = await computeBoundValues(
                buildAnswers({}),
                [blankTolerantRepeatableBinding],
                resolver,
            );

            // Act
            const locking = collectSectionLockingBindings(
                [blankTolerantRepeatableBinding],
                boundValues,
                resolver,
            );

            // Assert
            expect(locking).toEqual([blankTolerantRepeatableBinding]);
        });
    });
});

describe("getFormReadOnlyNodeIds", () => {
    describe("success", () => {
        // eForms locks per answer key, not per node: nothing is read-only in
        // every instance of a node there.
        it("returns no node-wide locks for the eForms concession notice", () => {
            // Act
            const resolved = getFormReadOnlyNodeIds(
                TedPublicationFormKey.ConcessionNotice,
            );

            // Assert
            expect(resolved).toEqual([]);
        });

        it("returns no read-only node ids for an unknown form key", () => {
            // Act
            const resolved = getFormReadOnlyNodeIds("bg:concession-notice");

            // Assert
            expect(resolved).toEqual([]);
        });
    });
});

describe("collectReadOnlyNodeKeys", () => {
    describe("success", () => {
        it("locks the app-owned organisation answers the seed filled", () => {
            // Arrange
            const countryKey = "BT-514-Organization-Company#0.0";

            // Act
            const resolved = collectReadOnlyNodeKeys(
                TedPublicationFormKey.ConcessionNotice,
                { values: {}, repeatables: [] },
            );

            // Assert
            expect(resolved).toContain(countryKey);
        });

        // The concedent's contact details are the source of truth for these, so a
        // blank one means that source is blank. Locking it regardless is what
        // stops the author typing a value the next profile sync overwrites.
        it("locks an app-owned answer the seed left empty", () => {
            // Act
            const resolved = collectReadOnlyNodeKeys(
                TedPublicationFormKey.ConcessionNotice,
                { values: {}, repeatables: [] },
            );

            // Assert
            expect(resolved).toContain("BT-513-Organization-Company#0.0");
            expect(resolved).toContain("BT-512-Organization-Company#0.0");
        });

        it("locks every answer a binding computed, row by row", async () => {
            // Arrange
            const boundValues = await computeBoundValues(
                buildAnswers({}),
                [repeatableBinding],
                resolverReturning({
                    "procedure.cpvAdditional": ["45000000", "45100000"],
                }),
            );

            // Act
            const resolved = collectReadOnlyNodeKeys(
                TedPublicationFormKey.ConcessionNotice,
                boundValues,
            );

            // Assert
            expect(resolved).toEqual(
                expect.arrayContaining([
                    answerKey(additionalCpvNodeId, "0.0"),
                    answerKey(additionalCpvNodeId, "0.1"),
                    answerKey(classificationTypeNodeId, "0.0"),
                ]),
            );
        });

        it("returns only the bound keys for a form key no provider claims", () => {
            // Arrange
            const boundValues = {
                values: { [titleKey]: "Bridge concession" },
                repeatables: [],
            };

            // Act
            const keys = collectReadOnlyNodeKeys("unclaimed:form", boundValues);

            // Assert
            expect(keys).toEqual([titleKey]);
        });

        it("returns no keys for an unknown form key and no bound values", () => {
            // Act
            const resolved = collectReadOnlyNodeKeys("bg:concession-notice", {
                values: {},
                repeatables: [],
            });

            // Assert
            expect(resolved).toEqual([]);
        });
    });
});

describe("applyAppOwnedAnswers", () => {
    describe("success", () => {
        it("restores an app-owned answer the posted answers changed", () => {
            // Arrange
            const reviewBodyCountryKey = answerKey(
                "BT-514-Organization-Company",
                "0.1",
            );
            const answers = buildAnswers({
                [reviewBodyCountryKey]: "DEU",
                [answerKey(titleNodeId)]: "Author title",
            });

            // Act
            const enforced = applyAppOwnedAnswers(
                TedPublicationFormKey.ConcessionNotice,
                answers,
            );

            // Assert
            expect(enforced.values[reviewBodyCountryKey]).toBe("BGR");
            expect(enforced.values[answerKey(titleNodeId)]).toBe(
                "Author title",
            );
        });

        it("raises a repeatable count the posted answers dropped below the app-owned rows", () => {
            // Arrange
            const organisationsKey = repeatableInstanceKey(
                "GR-Organisations",
                "0",
            );
            const answers = buildAnswers({}, { [organisationsKey]: 1 });

            // Act
            const enforced = applyAppOwnedAnswers(
                TedPublicationFormKey.ConcessionNotice,
                answers,
            );

            // Assert
            expect(enforced.repeatableInstances[organisationsKey]).toBe(2);
        });

        it("keeps a repeatable count the author raised above the app-owned rows", () => {
            // Arrange
            const organisationsKey = repeatableInstanceKey(
                "GR-Organisations",
                "0",
            );
            const answers = buildAnswers({}, { [organisationsKey]: 5 });

            // Act
            const enforced = applyAppOwnedAnswers(
                TedPublicationFormKey.ConcessionNotice,
                answers,
            );

            // Assert
            expect(enforced.repeatableInstances[organisationsKey]).toBe(5);
        });

        it("returns the answers unchanged for a form key no provider claims", () => {
            // Arrange
            const answers = buildAnswers({ [answerKey(titleNodeId)]: "Title" });

            // Act
            const enforced = applyAppOwnedAnswers("nope:unknown", answers);

            // Assert
            expect(enforced).toBe(answers);
        });
    });
});

describe("applyCorrigendumChangeAnswers", () => {
    describe("success", () => {
        it("restores the corrected reference a posted save tried to rewrite", () => {
            // Arrange
            const correctedNoticeVersionIdentifier =
                "4039abd1-af19-42cf-bce0-7c55806601e8-01";
            const answers = buildAnswers({
                [answerKey("BT-758-notice")]: "someone-elses-notice-01",
                [answerKey(titleNodeId)]: "Author title",
            });

            // Act
            const enforced = applyCorrigendumChangeAnswers(
                TedPublicationFormKey.ConcessionNotice,
                correctedNoticeVersionIdentifier,
                answers,
            );

            // Assert
            expect(enforced.values[answerKey("BT-758-notice")]).toBe(
                correctedNoticeVersionIdentifier,
            );
            expect(enforced.values[answerKey("BT-140-notice")]).toBe("cor-buy");
            expect(enforced.values[answerKey(titleNodeId)]).toBe(
                "Author title",
            );
        });

        it("returns the answers untouched when no provider supplies change values for the form", () => {
            // Arrange
            const answers = buildAnswers({
                [answerKey(titleNodeId)]: "Author title",
            });

            // Act
            const enforced = applyCorrigendumChangeAnswers(
                "unclaimed:form",
                "4039abd1-af19-42cf-bce0-7c55806601e8-01",
                answers,
            );

            // Assert
            expect(enforced).toBe(answers);
        });

        it("returns the answers untouched for a form that is not a corrigendum", () => {
            // Arrange
            const answers = buildAnswers({
                [answerKey(titleNodeId)]: "Author title",
            });

            // Act
            const enforced = applyCorrigendumChangeAnswers(
                TedPublicationFormKey.ConcessionNotice,
                null,
                answers,
            );

            // Assert
            expect(enforced).toBe(answers);
        });
    });
});

describe("collectBoundFieldSources", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe("success", () => {
        it("labels a grantor name bound from the concession's concedent name as basic data", () => {
            // Arrange
            const grantorNameKey = answerKey("grantor.name", "0");
            const boundValues = {
                values: { [grantorNameKey]: "Acme Municipality" },
                repeatables: [],
            };

            // Act
            const sources = collectBoundFieldSources(
                BgPublicationFormKey.ConcessionExecutionInfo,
                boundValues,
            );

            // Assert
            expect(sources).toMatchObject({
                [grantorNameKey]: "basicData",
            });
        });

        it("labels a binding sourced from a concedent field as contact details", () => {
            // Arrange
            const grantorTypeKey = answerKey("grantor.type", "0");
            const boundValues = {
                values: { [grantorTypeKey]: "national" },
                repeatables: [],
            };

            // Act
            const sources = collectBoundFieldSources(
                BgPublicationFormKey.ConcessionExecutionInfo,
                boundValues,
            );

            // Assert
            expect(sources).toMatchObject({
                [grantorTypeKey]: "concedentContactDetails",
            });
        });

        it("labels a binding sourced from the opening decision as the opening decision", () => {
            // Arrange
            const decisionNumberKey = answerKey("approvalDecision.number", "0");
            const decisionDateKey = answerKey("approvalDecision.date", "0");
            const boundValues = {
                values: {
                    [decisionNumberKey]: "РД-01-123",
                    [decisionDateKey]: "2026-11-02",
                },
                repeatables: [],
            };

            // Act
            const sources = collectBoundFieldSources(
                BgPublicationFormKey.ProcedureOpeningNotice,
                boundValues,
            );

            // Assert
            expect(sources).toMatchObject({
                [decisionNumberKey]: "openingDecision",
                [decisionDateKey]: "openingDecision",
            });
        });

        it("labels no source for a field bound to a fixed answer", () => {
            // Arrange
            const specialPermissionKey = answerKey(
                "participationConditions.specialPermissionOrMembership",
                "0",
            );
            const boundValues = {
                values: { [specialPermissionKey]: "true" },
                repeatables: [],
            };

            // Act
            const sources = collectBoundFieldSources(
                BgPublicationFormKey.ProcedureOpeningNotice,
                boundValues,
            );

            // Assert
            expect(sources).not.toHaveProperty(specialPermissionKey);
        });

        it("returns no sources for a form key no provider claims", () => {
            // Arrange
            const boundValues = {
                values: { [titleKey]: "Bridge concession" },
                repeatables: [],
            };

            // Act
            const sources = collectBoundFieldSources(
                "unclaimed:form",
                boundValues,
            );

            // Assert
            expect(sources).toEqual({});
        });

        it("leaves a blank-tolerant binding unattributed even when it bound a value", () => {
            // Arrange
            stubActiveBindingsDefinition();
            const blankTolerantKey = answerKey(blankTolerantNodeId);
            const boundValues = {
                values: {
                    [titleKey]: "Bridge concession",
                    [blankTolerantKey]: "1500000",
                },
                repeatables: [],
            };
            const resolver = resolverReturning(
                {},
                { blankTolerantSourceIds: new Set([blankTolerantSourceId]) },
            );

            // Act
            const sources = collectBoundFieldSources(
                activeBindingsFormKey,
                boundValues,
                resolver,
            );

            // Assert
            expect(sources).toEqual({ [titleKey]: "basicData" });
        });
    });
});
