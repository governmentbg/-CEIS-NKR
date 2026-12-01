import { describe, expect, it } from "vitest";

import type {
    BgDefinitionSource,
    BgNodeSource,
    BgPageLayoutSource,
    BgRuleSource,
    BgSectionSource,
} from "../../application/providers/bg/definition-source";
import type { BgDefinitionPlan } from "../../application/providers/bg/plan-bg-definition";
import {
    bgFormCode,
    bgNodeLabelKeyword,
    bgPageTitleKeyword,
    bgRuleMessageKeyword,
    bgSectionLabelKeyword,
    planBgDefinition,
} from "../../application/providers/bg/plan-bg-definition";
import { findSection, type PublicationFormSection } from "../../domain";

const formKey = "bg:bgp001";
const version = "v1";

function sourceWith(
    overrides: Partial<BgDefinitionSource> = {},
): BgDefinitionSource {
    return {
        formKey,
        version,
        title: "Национално обявление за откриване на процедура",
        nodes: [
            {
                id: "concessionName",
                fieldType: "text",
                label: { bg: "Наименование", en: "Concession name" },
                bindingSourceId: "procedure.concessionName",
            },
            {
                id: "grantor.address.municipality",
                fieldType: "combobox",
                label: { bg: "Община", en: "Municipality" },
                nomenclature: { source: "municipality" },
            },
            {
                id: "grantor.address.settlement",
                fieldType: "combobox",
                label: { bg: "Град/село", en: "Settlement" },
                nomenclature: {
                    source: "settlement",
                    cascadeFromNodeId: "grantor.address.municipality",
                },
            },
        ],
        sections: [
            {
                id: "section-1",
                label: {
                    bg: "Административна информация",
                    en: "Administrative",
                },
                children: [
                    { node: "concessionName" },
                    {
                        section: {
                            id: "section-1-2",
                            label: { bg: "Адрес", en: "Address" },
                            children: [
                                { node: "grantor.address.municipality" },
                                { node: "grantor.address.settlement" },
                            ],
                        },
                    },
                ],
            },
        ],
        ...overrides,
    };
}

function layoutWith(
    overrides: Partial<BgPageLayoutSource> = {},
): BgPageLayoutSource {
    return {
        pages: [{ id: "page-1", sectionId: "section-1" }],
        ...overrides,
    };
}

// A repeatable group whose two columns come from index-aligned procedure arrays,
// the shape award criteria need.
function repeatableBoundSource(): BgDefinitionSource {
    return {
        formKey,
        version,
        title: "Критерии за възлагане",
        nodes: [
            {
                id: "awardCriteria.criterion",
                fieldType: "text",
                label: { bg: "Критерий", en: "Criterion" },
            },
            {
                id: "awardCriteria.relativeWeight",
                fieldType: "number",
                label: { bg: "Тежест", en: "Weight" },
            },
        ],
        sections: [
            {
                id: "section-1",
                label: { bg: "Секция", en: "Section" },
                children: [
                    {
                        section: {
                            id: "awardCriteria",
                            label: { bg: "Критерии", en: "Criteria" },
                            repeatable: true,
                            bindings: [
                                {
                                    nodeId: "awardCriteria.criterion",
                                    sourceId: "procedure.awardCriteriaNames",
                                },
                                {
                                    nodeId: "awardCriteria.relativeWeight",
                                    sourceId: "procedure.awardCriteriaWeights",
                                },
                            ],
                            children: [
                                { node: "awardCriteria.criterion" },
                                { node: "awardCriteria.relativeWeight" },
                            ],
                        },
                    },
                ],
            },
        ],
    };
}

function repeatableBoundLayout(): BgPageLayoutSource {
    return { pages: [{ id: "page-1", sectionId: "section-1" }] };
}

function findPlannedSection(
    plan: BgDefinitionPlan | null,
    sectionId: string,
): PublicationFormSection | null {
    return plan ? findSection(plan.definition.schema, sectionId) : null;
}

function numberedSectionSource(section: {
    readonly id: string;
    readonly pointNumber?: string;
}): BgDefinitionSource {
    return {
        formKey,
        version,
        title: "Национално обявление",
        nodes: [
            {
                id: "concessionName",
                fieldType: "text",
                label: { bg: "Наименование", en: "Concession name" },
            },
        ],
        sections: [
            {
                id: section.id,
                label: { bg: "Раздел", en: "Section" },
                ...(section.pointNumber !== undefined
                    ? { pointNumber: section.pointNumber }
                    : {}),
                children: [{ node: "concessionName" }],
            },
        ],
    };
}

function numberedSectionLayout(sectionId = "1.4.2"): BgPageLayoutSource {
    return { pages: [{ id: "page-1", sectionId }] };
}

describe("bgFormCode", () => {
    describe("success", () => {
        it("returns a form key without a provider prefix unchanged", () => {
            // Arrange
            const bareFormKey = "bgp001";

            // Act
            const code = bgFormCode(bareFormKey);

            // Assert
            expect(code).toBe(bareFormKey);
        });
    });
});

function presentOn(fieldId: string) {
    return {
        op: "present",
        field: { id: fieldId, absolute: false },
    } as const;
}

const concessionNode: BgNodeSource = {
    id: "concessionName",
    fieldType: "text",
    label: { bg: "Наименование", en: "Concession name" },
};

const municipalityNode: BgNodeSource = {
    id: "grantor.address.municipality",
    fieldType: "combobox",
    label: { bg: "Община", en: "Municipality" },
    nomenclature: { source: "municipality" },
};

const settlementNode: BgNodeSource = {
    id: "grantor.address.settlement",
    fieldType: "combobox",
    label: { bg: "Град/село", en: "Settlement" },
    nomenclature: {
        source: "settlement",
        cascadeFromNodeId: "grantor.address.municipality",
    },
};

const addressSection: BgSectionSource = {
    id: "section-1-2",
    label: { bg: "Адрес", en: "Address" },
    children: [
        { node: "grantor.address.municipality" },
        { node: "grantor.address.settlement" },
    ],
};

describe("planBgDefinition", () => {
    describe("success", () => {
        it("carries a field's authored point number, hidden flag, preset and constraints into the schema", () => {
            // Arrange
            const source = sourceWith({
                nodes: [
                    {
                        ...concessionNode,
                        pointNumber: "2.1",
                        hidden: true,
                        presetValue: "Preset",
                        constraints: { required: true },
                    },
                    municipalityNode,
                    settlementNode,
                ],
            });

            // Act
            const { errors, plan } = planBgDefinition(source, layoutWith());

            // Assert
            expect(errors).toEqual([]);
            expect(plan?.definition.schema.nodes.concessionName).toMatchObject({
                pointNumber: "2.1",
                hidden: true,
                presetValue: "Preset",
                constraints: { required: true },
            });
        });

        it("carries an option's disabled flag and visibility predicate into the schema", () => {
            // Arrange
            const visibleWhen = presentOn("choice");
            const source: BgDefinitionSource = {
                formKey,
                version,
                title: "Choice",
                nodes: [
                    {
                        id: "choice",
                        fieldType: "combobox",
                        label: { bg: "Избор", en: "Choice" },
                        options: [
                            {
                                value: "yes",
                                label: { bg: "Да", en: "Yes" },
                                disabled: true,
                                visibleWhen,
                            },
                            { value: "no", label: { bg: "Не", en: "No" } },
                        ],
                    },
                ],
                sections: [
                    {
                        id: "section-1",
                        label: { bg: "Секция", en: "Section" },
                        children: [{ node: "choice" }],
                    },
                ],
            };

            // Act
            const { errors, plan } = planBgDefinition(source, layoutWith());

            // Assert
            expect(errors).toEqual([]);
            expect(
                plan?.definition.schema.nodes.choice?.options?.[0],
            ).toMatchObject({ value: "yes", disabled: true, visibleWhen });
        });

        it("carries a nested section's hidden flag, instance cap and visibility predicate into the schema", () => {
            // Arrange
            const visibleWhen = presentOn("concessionName");
            const source = sourceWith({
                sections: [
                    {
                        id: "section-1",
                        label: {
                            bg: "Административна информация",
                            en: "Administrative",
                        },
                        children: [
                            { node: "concessionName" },
                            {
                                section: {
                                    ...addressSection,
                                    repeatable: true,
                                    hidden: true,
                                    maxInstances: 3,
                                    visibleWhen,
                                },
                            },
                        ],
                    },
                ],
            });

            // Act
            const { errors, plan } = planBgDefinition(source, layoutWith());

            // Assert
            expect(errors).toEqual([]);
            expect(findPlannedSection(plan, "section-1-2")).toMatchObject({
                repeatable: true,
                hidden: true,
                maxInstances: 3,
                visibleWhen,
            });
        });

        it("carries a rule's scope section and severity into the schema", () => {
            // Arrange
            const source = sourceWith({
                rules: [
                    {
                        ruleId: "scopedRule",
                        mustHold: presentOn("concessionName"),
                        message: { bg: "Съобщение", en: "Message" },
                        scopeSectionId: "section-1",
                        severity: "warning",
                    },
                ],
            });

            // Act
            const { errors, plan } = planBgDefinition(source, layoutWith());

            // Assert
            expect(errors).toEqual([]);
            expect(plan?.definition.schema.rules?.[0]).toMatchObject({
                ruleId: "scopedRule",
                scopeSectionId: "section-1",
                severity: "warning",
            });
        });

        it("builds a schema whose labels are generated keywords", () => {
            // Arrange
            const source = sourceWith();

            // Act
            const { errors, plan } = planBgDefinition(source, layoutWith());

            // Assert
            expect(errors).toEqual([]);
            expect(plan?.definition.schema.nodes.concessionName?.label).toBe(
                bgNodeLabelKeyword(formKey, "concessionName"),
            );
            expect(plan?.definition.schema.sections[0]?.label).toBe(
                bgSectionLabelKeyword(formKey, "section-1"),
            );
        });

        it("pins the schema to the authored version", () => {
            // Act
            const { plan } = planBgDefinition(sourceWith(), layoutWith());

            // Assert
            expect(plan?.definition.schema.providerVersion).toBe(version);
            expect(plan?.definition.version).toBe(version);
        });

        it("emits a binding and a read-only node id for a field naming a prefill source", () => {
            // Act
            const { plan } = planBgDefinition(sourceWith(), layoutWith());

            // Assert
            expect(plan?.definition.bindings).toEqual([
                {
                    nodeKey: "concessionName#0",
                    sourceId: "procedure.concessionName",
                },
            ]);
            expect(plan?.definition.readOnlyNodeIds).toEqual([
                "concessionName",
            ]);
            expect(plan?.definition.schema.nodes.concessionName?.readOnly).toBe(
                true,
            );
        });

        it("emits a constant binding and a read-only node id for a field declaring a fixed answer", () => {
            // Arrange
            const constant = "true";
            const source = sourceWith({
                nodes: [
                    { ...concessionNode, bindingConstant: constant },
                    municipalityNode,
                    settlementNode,
                ],
            });

            // Act
            const { errors, plan } = planBgDefinition(source, layoutWith());

            // Assert
            expect(errors).toEqual([]);
            expect(plan?.definition.bindings).toEqual([
                { nodeKey: "concessionName#0", constant },
            ]);
            expect(plan?.definition.readOnlyNodeIds).toEqual([
                concessionNode.id,
            ]);
            expect(plan?.definition.schema.nodes.concessionName?.readOnly).toBe(
                true,
            );
        });

        it("conditions a constant binding on the field's own visibility predicate", () => {
            // Arrange
            const visibleWhen = presentOn(municipalityNode.id);
            const source = sourceWith({
                nodes: [
                    {
                        ...concessionNode,
                        bindingConstant: "true",
                        constraints: { visibleWhen },
                    },
                    municipalityNode,
                    settlementNode,
                ],
            });

            // Act
            const { errors, plan } = planBgDefinition(source, layoutWith());

            // Assert
            expect(errors).toEqual([]);
            expect(plan?.definition.bindings).toEqual([
                {
                    nodeKey: "concessionName#0",
                    constant: "true",
                    appliesWhen: visibleWhen,
                },
            ]);
        });

        it("leaves an unbound field editable", () => {
            // Act
            const { plan } = planBgDefinition(sourceWith(), layoutWith());

            // Assert
            expect(
                plan?.definition.schema.nodes["grantor.address.settlement"]
                    ?.readOnly,
            ).toBe(false);
        });

        it("numbers a section whose id already is its specification point", () => {
            // Arrange
            const pointNumber = "1.4.2";
            const source = numberedSectionSource({ id: pointNumber });

            // Act
            const { errors, plan } = planBgDefinition(
                source,
                numberedSectionLayout(),
            );

            // Assert
            expect(errors).toEqual([]);
            expect(findPlannedSection(plan, pointNumber)?.pointNumber).toBe(
                pointNumber,
            );
        });

        it("numbers a semantically named section from its authored point", () => {
            // Arrange
            const sectionId = "concessionObject.locations";
            const pointNumber = "2.2.5.1";
            const source = numberedSectionSource({
                id: sectionId,
                pointNumber,
            });

            // Act
            const { errors, plan } = planBgDefinition(
                source,
                numberedSectionLayout(sectionId),
            );

            // Assert
            expect(errors).toEqual([]);
            expect(findPlannedSection(plan, sectionId)?.pointNumber).toBe(
                pointNumber,
            );
        });

        it("leaves a letter-suffixed tab layer unnumbered", () => {
            // Arrange
            const sectionId = "2-a";
            const source = numberedSectionSource({ id: sectionId });

            // Act
            const { errors, plan } = planBgDefinition(
                source,
                numberedSectionLayout(sectionId),
            );

            // Assert
            expect(errors).toEqual([]);
            expect(
                findPlannedSection(plan, sectionId)?.pointNumber,
            ).toBeUndefined();
        });

        it("collects a keyword seed per node, section and rule label", () => {
            // Arrange
            const message = {
                bg: "Изберете поне едно",
                en: "Select at least one",
            };
            const source = sourceWith({
                rules: [
                    {
                        ruleId: "communicationMeansRequired",
                        mustHold: {
                            op: "present",
                            field: { id: "concessionName", absolute: false },
                        },
                        message,
                    },
                ],
            });

            // Act
            const { plan } = planBgDefinition(source, layoutWith());

            // Assert
            const ruleKeyword = bgRuleMessageKeyword(
                formKey,
                "communicationMeansRequired",
            );
            expect(plan?.keywordEntries.get(ruleKeyword)).toEqual(message);
            expect(plan?.definition.schema.rules?.[0]?.messageKey).toBe(
                ruleKeyword,
            );
            expect([...(plan?.keywordEntries.keys() ?? [])].sort()).toEqual(
                [
                    bgNodeLabelKeyword(formKey, "concessionName"),
                    bgNodeLabelKeyword(formKey, "grantor.address.municipality"),
                    bgNodeLabelKeyword(formKey, "grantor.address.settlement"),
                    bgSectionLabelKeyword(formKey, "section-1"),
                    bgSectionLabelKeyword(formKey, "section-1-2"),
                    ruleKeyword,
                ].sort(),
            );
        });

        it("carries named tab section ids into the page layout", () => {
            // Arrange
            const layout = layoutWith({
                pages: [
                    {
                        id: "page-1",
                        sectionId: "section-1",
                        tabSectionIds: ["section-1-2"],
                    },
                ],
            });

            // Act
            const { errors, plan } = planBgDefinition(sourceWith(), layout);

            // Assert
            expect(errors).toEqual([]);
            expect(plan?.definition.pageLayout.pages[0]?.tabSectionIds).toEqual(
                ["section-1-2"],
            );
        });

        it("gives an authored page title its own keyword and seeds its text", () => {
            // Arrange
            const title = { bg: "Данни за концедента", en: "Grantor data" };
            const layout = layoutWith({
                pages: [{ id: "page-1", sectionId: "section-1", title }],
            });

            // Act
            const { errors, plan } = planBgDefinition(sourceWith(), layout);

            // Assert
            expect(errors).toEqual([]);
            const titleKeyword = bgPageTitleKeyword(formKey, "page-1");
            expect(plan?.definition.pageLayout.pages[0]?.titleKey).toBe(
                titleKeyword,
            );
            expect(plan?.keywordEntries.get(titleKeyword)).toEqual(title);
        });

        it("preserves an authored empty tab list, which is the explicit no-tabs signal", () => {
            // Arrange
            const layout = layoutWith({
                pages: [
                    {
                        id: "page-1",
                        sectionId: "section-1",
                        tabSectionIds: [],
                    },
                ],
            });

            // Act
            const { errors, plan } = planBgDefinition(sourceWith(), layout);

            // Assert
            expect(errors).toEqual([]);
            expect(plan?.definition.pageLayout.pages[0]?.tabSectionIds).toEqual(
                [],
            );
        });

        it("emits one repeatable binding per bound column of a group and locks the group", () => {
            // Arrange
            const source = repeatableBoundSource();

            // Act
            const { errors, plan } = planBgDefinition(
                source,
                repeatableBoundLayout(),
            );

            // Assert
            expect(errors).toEqual([]);
            expect(plan?.definition.bindings).toEqual([
                {
                    sectionId: "awardCriteria",
                    parentInstancePath: "0",
                    nodeId: "awardCriteria.criterion",
                    sourceId: "procedure.awardCriteriaNames",
                },
                {
                    sectionId: "awardCriteria",
                    parentInstancePath: "0",
                    nodeId: "awardCriteria.relativeWeight",
                    sourceId: "procedure.awardCriteriaWeights",
                },
            ]);
            expect(plan?.definition.readOnlyNodeIds).toEqual([
                "awardCriteria.criterion",
                "awardCriteria.relativeWeight",
            ]);
            expect(plan?.definition.schema.sections[0]?.children[0]).toEqual(
                expect.objectContaining({ kind: "section" }),
            );
            expect(findPlannedSection(plan, "awardCriteria")?.readOnly).toBe(
                true,
            );
        });

        it("carries a column's omit-when-empty flag onto its repeatable binding", () => {
            // Arrange
            const source = repeatableBoundSource();
            const awardCriteria = source.sections[0]?.children[0];
            if (!awardCriteria || !("section" in awardCriteria)) {
                throw new Error("The fixture lost its bound group.");
            }
            const withOptionalColumn: BgDefinitionSource = {
                ...source,
                sections: [
                    {
                        id: "section-1",
                        label: { bg: "Секция", en: "Section" },
                        children: [
                            {
                                section: {
                                    ...awardCriteria.section,
                                    bindings: [
                                        {
                                            nodeId: "awardCriteria.criterion",
                                            sourceId:
                                                "procedure.awardCriteriaNames",
                                        },
                                        {
                                            nodeId: "awardCriteria.relativeWeight",
                                            sourceId:
                                                "procedure.awardCriteriaWeights",
                                            omitWhenEmpty: true,
                                        },
                                    ],
                                },
                            },
                        ],
                    },
                ],
            };

            // Act
            const { errors, plan } = planBgDefinition(
                withOptionalColumn,
                repeatableBoundLayout(),
            );

            // Assert
            expect(errors).toEqual([]);
            expect(plan?.definition.bindings).toEqual([
                expect.not.objectContaining({ omitWhenEmpty: true }),
                expect.objectContaining({
                    nodeId: "awardCriteria.relativeWeight",
                    omitWhenEmpty: true,
                }),
            ]);
        });

        it("counts a repeatable ancestor into the bound group's parent instance path", () => {
            // Arrange
            const source = repeatableBoundSource();
            const nested: BgDefinitionSource = {
                ...source,
                sections: [
                    {
                        id: "section-1",
                        label: { bg: "Секция", en: "Section" },
                        repeatable: true,
                        children: source.sections[0]?.children ?? [],
                    },
                ],
            };

            // Act
            const { errors, plan } = planBgDefinition(
                nested,
                repeatableBoundLayout(),
            );

            // Assert
            expect(errors).toEqual([]);
            expect(plan?.definition.bindings).toEqual([
                expect.objectContaining({ parentInstancePath: "0.0" }),
                expect.objectContaining({ parentInstancePath: "0.0" }),
            ]);
        });

        it("carries an option's visibility predicate into the schema", () => {
            // Arrange
            const visibleWhen = {
                op: "eq",
                field: { id: "concessionName", absolute: true },
                value: "yes",
            } as const;
            const source = sourceWith({
                nodes: [
                    ...sourceWith().nodes,
                    {
                        id: "hasExtensions",
                        fieldType: "radio",
                        label: { bg: "Удължавания", en: "Extensions" },
                        options: [
                            { value: "no", label: { bg: "Не", en: "No" } },
                            {
                                value: "yesUndetermined",
                                label: { bg: "Да", en: "Yes" },
                                visibleWhen,
                            },
                        ],
                    },
                ],
                sections: [
                    {
                        id: "section-1",
                        label: { bg: "Секция", en: "Section" },
                        children: [
                            { node: "concessionName" },
                            { node: "grantor.address.municipality" },
                            { node: "grantor.address.settlement" },
                            { node: "hasExtensions" },
                        ],
                    },
                ],
            });

            // Act
            const { errors, plan } = planBgDefinition(source, layoutWith());

            // Assert
            expect(errors).toEqual([]);
            expect(plan?.definition.schema.nodes.hasExtensions.options).toEqual(
                [
                    { value: "no", label: { bg: "Не", en: "No" } },
                    {
                        value: "yesUndetermined",
                        label: { bg: "Да", en: "Yes" },
                        visibleWhen,
                    },
                ],
            );
        });

        it("produces identical output when planned twice from the same input", () => {
            // Arrange
            const source = sourceWith();
            const layout = layoutWith();

            // Act
            const first = planBgDefinition(source, layout);
            const second = planBgDefinition(source, layout);

            // Assert
            expect(JSON.stringify(first.plan?.definition)).toBe(
                JSON.stringify(second.plan?.definition),
            );
        });
    });

    describe("failure", () => {
        it("reports a node point number that is not a dotted decimal", () => {
            // Arrange
            const source = sourceWith({
                nodes: [
                    { ...concessionNode, pointNumber: "2.1-x" },
                    municipalityNode,
                    settlementNode,
                ],
            });

            // Act
            const { errors, plan } = planBgDefinition(source, layoutWith());

            // Assert
            expect(plan).toBeNull();
            expect(
                errors.some((error) =>
                    error.includes('declares point number "2.1-x"'),
                ),
            ).toBe(true);
        });

        it("reports a field declaring both a binding source and a binding constant", () => {
            // Arrange
            const source = sourceWith({
                nodes: [
                    {
                        ...concessionNode,
                        bindingSourceId: "procedure.concessionName",
                        bindingConstant: "true",
                    },
                    municipalityNode,
                    settlementNode,
                ],
            });

            // Act
            const { errors, plan } = planBgDefinition(source, layoutWith());

            // Assert
            expect(plan).toBeNull();
            expect(errors).toContain(
                `Node "${concessionNode.id}" declares both a binding source and a binding constant.`,
            );
        });

        it("reports a node point number already claimed by a section", () => {
            // Arrange
            const source = sourceWith({
                sections: [
                    {
                        id: "section-1",
                        label: {
                            bg: "Административна информация",
                            en: "Administrative",
                        },
                        pointNumber: "2.1",
                        children: [
                            { node: "concessionName" },
                            { section: addressSection },
                        ],
                    },
                ],
                nodes: [
                    { ...concessionNode, pointNumber: "2.1" },
                    municipalityNode,
                    settlementNode,
                ],
            });

            // Act
            const { errors, plan } = planBgDefinition(source, layoutWith());

            // Assert
            expect(plan).toBeNull();
            expect(
                errors.some((error) =>
                    error.includes('Point number "2.1" is claimed by both'),
                ),
            ).toBe(true);
        });

        it("reports an option missing a label locale", () => {
            // Arrange
            const source: BgDefinitionSource = {
                formKey,
                version,
                title: "Choice",
                nodes: [
                    {
                        id: "choice",
                        fieldType: "combobox",
                        label: { bg: "Избор", en: "Choice" },
                        options: [
                            {
                                value: "yes",
                                label: { bg: "Да", en: "" },
                            },
                        ],
                    },
                ],
                sections: [
                    {
                        id: "section-1",
                        label: { bg: "Секция", en: "Section" },
                        children: [{ node: "choice" }],
                    },
                ],
            };

            // Act
            const { errors, plan } = planBgDefinition(source, layoutWith());

            // Assert
            expect(plan).toBeNull();
            expect(
                errors.some((error) =>
                    error.includes('Option "yes" of node "choice"'),
                ),
            ).toBe(true);
        });

        it("reports a section missing a label locale", () => {
            // Arrange
            const source = sourceWith({
                sections: [
                    {
                        id: "section-1",
                        label: { bg: "Административна информация", en: "" },
                        children: [
                            { node: "concessionName" },
                            { node: "grantor.address.municipality" },
                            { node: "grantor.address.settlement" },
                        ],
                    },
                ],
            });

            // Act
            const { errors, plan } = planBgDefinition(source, layoutWith());

            // Assert
            expect(plan).toBeNull();
            expect(
                errors.some((error) =>
                    error.includes(
                        'Section "section-1" is missing a label locale.',
                    ),
                ),
            ).toBe(true);
        });

        it("reports a node placed in two sections", () => {
            // Arrange
            const source = sourceWith({
                sections: [
                    {
                        id: "section-1",
                        label: {
                            bg: "Административна информация",
                            en: "Administrative",
                        },
                        children: [
                            { node: "concessionName" },
                            { node: "grantor.address.municipality" },
                            { node: "grantor.address.settlement" },
                        ],
                    },
                    {
                        id: "section-2",
                        label: { bg: "Допълнение", en: "Addition" },
                        children: [{ node: "concessionName" }],
                    },
                ],
            });

            // Act
            const { errors, plan } = planBgDefinition(
                source,
                layoutWith({
                    pages: [
                        { id: "page-1", sectionId: "section-1" },
                        { id: "page-2", sectionId: "section-2" },
                    ],
                }),
            );

            // Assert
            expect(plan).toBeNull();
            expect(
                errors.some((error) =>
                    error.includes('Node "concessionName" is placed in both'),
                ),
            ).toBe(true);
        });

        it("reports a settlement cascading from an unknown node", () => {
            // Arrange
            const source = sourceWith({
                nodes: [
                    concessionNode,
                    municipalityNode,
                    {
                        ...settlementNode,
                        nomenclature: {
                            source: "settlement",
                            cascadeFromNodeId: "noSuchNode",
                        },
                    },
                ],
            });

            // Act
            const { errors, plan } = planBgDefinition(source, layoutWith());

            // Assert
            expect(plan).toBeNull();
            expect(
                errors.some((error) =>
                    error.includes('cascades from unknown node "noSuchNode"'),
                ),
            ).toBe(true);
        });

        it("reports a field's visibility predicate naming an unknown node", () => {
            // Arrange
            const source = sourceWith({
                nodes: [
                    {
                        ...concessionNode,
                        constraints: { visibleWhen: presentOn("noSuchField") },
                    },
                    municipalityNode,
                    settlementNode,
                ],
            });

            // Act
            const { errors, plan } = planBgDefinition(source, layoutWith());

            // Assert
            expect(plan).toBeNull();
            expect(
                errors.some((error) =>
                    error.includes(
                        'A predicate references unknown node "noSuchField"',
                    ),
                ),
            ).toBe(true);
        });

        it("reports a field's required-when predicate naming an unknown node", () => {
            // Arrange
            const source = sourceWith({
                nodes: [
                    {
                        ...concessionNode,
                        constraints: { requiredWhen: presentOn("noSuchField") },
                    },
                    municipalityNode,
                    settlementNode,
                ],
            });

            // Act
            const { errors, plan } = planBgDefinition(source, layoutWith());

            // Assert
            expect(plan).toBeNull();
            expect(
                errors.some((error) =>
                    error.includes(
                        'A predicate references unknown node "noSuchField"',
                    ),
                ),
            ).toBe(true);
        });

        it("reports a section's visibility predicate naming an unknown node", () => {
            // Arrange
            const source = sourceWith({
                sections: [
                    {
                        id: "section-1",
                        label: {
                            bg: "Административна информация",
                            en: "Administrative",
                        },
                        visibleWhen: presentOn("noSuchField"),
                        children: [
                            { node: "concessionName" },
                            { section: addressSection },
                        ],
                    },
                ],
            });

            // Act
            const { errors, plan } = planBgDefinition(source, layoutWith());

            // Assert
            expect(plan).toBeNull();
            expect(
                errors.some((error) =>
                    error.includes(
                        'A predicate references unknown node "noSuchField"',
                    ),
                ),
            ).toBe(true);
        });

        it("reports two rules sharing an id", () => {
            // Arrange
            const rule: BgRuleSource = {
                ruleId: "duplicatedRule",
                mustHold: presentOn("concessionName"),
                message: { bg: "Съобщение", en: "Message" },
            };
            const source = sourceWith({ rules: [rule, rule] });

            // Act
            const { errors, plan } = planBgDefinition(source, layoutWith());

            // Assert
            expect(plan).toBeNull();
            expect(
                errors.some((error) =>
                    error.includes('Duplicate rule id "duplicatedRule"'),
                ),
            ).toBe(true);
        });

        it("reports a rule message missing a locale", () => {
            // Arrange
            const source = sourceWith({
                rules: [
                    {
                        ruleId: "untranslatedRule",
                        mustHold: presentOn("concessionName"),
                        message: { bg: "Съобщение", en: "" },
                    },
                ],
            });

            // Act
            const { errors, plan } = planBgDefinition(source, layoutWith());

            // Assert
            expect(plan).toBeNull();
            expect(
                errors.some((error) =>
                    error.includes(
                        'Rule "untranslatedRule" is missing a message locale.',
                    ),
                ),
            ).toBe(true);
        });

        it("reports a rule scoped to an unknown section", () => {
            // Arrange
            const source = sourceWith({
                rules: [
                    {
                        ruleId: "scopedRule",
                        mustHold: presentOn("concessionName"),
                        message: { bg: "Съобщение", en: "Message" },
                        scopeSectionId: "noSuchSection",
                    },
                ],
            });

            // Act
            const { errors, plan } = planBgDefinition(source, layoutWith());

            // Assert
            expect(plan).toBeNull();
            expect(
                errors.some((error) =>
                    error.includes(
                        'Rule "scopedRule" is scoped to unknown section "noSuchSection".',
                    ),
                ),
            ).toBe(true);
        });

        it("reports a page title missing a locale", () => {
            // Arrange
            const source = sourceWith();
            const layout = layoutWith({
                pages: [
                    {
                        id: "page-1",
                        sectionId: "section-1",
                        title: { bg: "Начало", en: "" },
                    },
                ],
            });

            // Act
            const { errors, plan } = planBgDefinition(source, layout);

            // Assert
            expect(plan).toBeNull();
            expect(
                errors.some((error) =>
                    error.includes('Page "page-1" is missing a title locale.'),
                ),
            ).toBe(true);
        });

        it("reports a duplicate node id", () => {
            // Arrange
            const source = sourceWith();
            const duplicated = sourceWith({
                nodes: [...source.nodes, source.nodes[0] as never],
            });

            // Act
            const { errors, plan } = planBgDefinition(duplicated, layoutWith());

            // Assert
            expect(plan).toBeNull();
            expect(
                errors.some((error) => error.includes("Duplicate node id")),
            ).toBe(true);
        });

        it("reports a duplicate section id", () => {
            // Arrange
            const source = sourceWith({
                sections: [
                    {
                        id: "section-1",
                        label: { bg: "Раздел", en: "Section" },
                        children: [
                            { node: "concessionName" },
                            {
                                section: {
                                    id: "section-1",
                                    label: { bg: "Пак", en: "Again" },
                                    children: [
                                        {
                                            node: "grantor.address.municipality",
                                        },
                                        {
                                            node: "grantor.address.settlement",
                                        },
                                    ],
                                },
                            },
                        ],
                    },
                ],
            });

            // Act
            const { errors } = planBgDefinition(source, layoutWith());

            // Assert
            expect(
                errors.some((error) =>
                    error.includes('Duplicate section id "section-1"'),
                ),
            ).toBe(true);
        });

        it("reports an authored point number that is not a dotted decimal", () => {
            // Arrange
            const source = numberedSectionSource({
                id: "concessionObject.locations",
                pointNumber: "2.2.5.1-a",
            });

            // Act
            const { errors, plan } = planBgDefinition(
                source,
                numberedSectionLayout("concessionObject.locations"),
            );

            // Assert
            expect(plan).toBeNull();
            expect(
                errors.some((error) =>
                    error.includes('point number "2.2.5.1-a"'),
                ),
            ).toBe(true);
        });

        it("reports two sections claiming the same point number", () => {
            // Arrange
            const pointNumber = "1.1";
            const source = sourceWith({
                sections: [
                    {
                        id: pointNumber,
                        label: { bg: "Раздел", en: "Section" },
                        children: [
                            { node: "concessionName" },
                            {
                                section: {
                                    id: "grantor.jointAuthorities",
                                    label: { bg: "Органи", en: "Authorities" },
                                    pointNumber,
                                    children: [
                                        {
                                            node: "grantor.address.municipality",
                                        },
                                        {
                                            node: "grantor.address.settlement",
                                        },
                                    ],
                                },
                            },
                        ],
                    },
                ],
            });

            // Act
            const { errors, plan } = planBgDefinition(
                source,
                numberedSectionLayout(pointNumber),
            );

            // Assert
            expect(plan).toBeNull();
            expect(
                errors.some((error) =>
                    error.includes(`Point number "${pointNumber}" is claimed`),
                ),
            ).toBe(true);
        });

        it("reports a section referencing an unknown node", () => {
            // Arrange
            const source = sourceWith({
                sections: [
                    {
                        id: "section-1",
                        label: { bg: "Раздел", en: "Section" },
                        children: [
                            { node: "concessionName" },
                            { node: "ghostField" },
                            {
                                section: {
                                    id: "section-1-2",
                                    label: { bg: "Адрес", en: "Address" },
                                    children: [
                                        {
                                            node: "grantor.address.municipality",
                                        },
                                        {
                                            node: "grantor.address.settlement",
                                        },
                                    ],
                                },
                            },
                        ],
                    },
                ],
            });

            // Act
            const { errors } = planBgDefinition(source, layoutWith());

            // Assert
            expect(errors.some((error) => error.includes("ghostField"))).toBe(
                true,
            );
        });

        it("reports a predicate naming an unknown node", () => {
            // Arrange
            const source = sourceWith({
                rules: [
                    {
                        ruleId: "danglingPredicate",
                        mustHold: {
                            op: "present",
                            field: { id: "noSuchField", absolute: false },
                        },
                        message: { bg: "Съобщение", en: "Message" },
                    },
                ],
            });

            // Act
            const { errors } = planBgDefinition(source, layoutWith());

            // Assert
            expect(
                errors.some((error) =>
                    error.includes(
                        'A predicate references unknown node "noSuchField"',
                    ),
                ),
            ).toBe(true);
        });

        it("reports an option predicate naming an unknown node", () => {
            // Arrange
            const source = sourceWith({
                nodes: sourceWith().nodes.map((node) =>
                    node.id === "concessionName"
                        ? {
                              ...node,
                              fieldType: "radio" as const,
                              options: [
                                  {
                                      value: "other",
                                      label: { bg: "Друго", en: "Other" },
                                      visibleWhen: {
                                          op: "eq" as const,
                                          field: {
                                              id: "noSuchFlag",
                                              absolute: true,
                                          },
                                          value: "yes",
                                      },
                                  },
                              ],
                          }
                        : node,
                ),
            });

            // Act
            const { errors } = planBgDefinition(source, layoutWith());

            // Assert
            expect(
                errors.some((error) =>
                    error.includes(
                        'A predicate references unknown node "noSuchFlag"',
                    ),
                ),
            ).toBe(true);
        });

        it("reports a rule anchored to an unknown node", () => {
            // Arrange
            const source = sourceWith({
                rules: [
                    {
                        ruleId: "danglingAnchor",
                        mustHold: {
                            op: "present",
                            field: { id: "concessionName", absolute: false },
                        },
                        message: { bg: "Съобщение", en: "Message" },
                        anchorNodeId: "noSuchField",
                    },
                ],
            });

            // Act
            const { errors } = planBgDefinition(source, layoutWith());

            // Assert
            expect(
                errors.some((error) => error.includes("anchors to unknown")),
            ).toBe(true);
        });

        it("reports a tab id that is not a descendant of its page section", () => {
            // Arrange
            const layout = layoutWith({
                pages: [
                    {
                        id: "page-1",
                        sectionId: "section-1",
                        tabSectionIds: ["section-1"],
                    },
                ],
            });

            // Act
            const { errors } = planBgDefinition(sourceWith(), layout);

            // Assert
            expect(
                errors.some((error) => error.includes("not a descendant")),
            ).toBe(true);
        });

        it("reports a root section covered by no page", () => {
            // Act
            const { errors } = planBgDefinition(
                sourceWith(),
                layoutWith({ pages: [] }),
            );

            // Assert
            expect(
                errors.some((error) =>
                    error.includes("not covered by any page"),
                ),
            ).toBe(true);
        });

        it("reports a page naming a non-root section as its left-menu entry", () => {
            // Act
            const { errors } = planBgDefinition(
                sourceWith(),
                layoutWith({
                    pages: [
                        { id: "page-1", sectionId: "section-1" },
                        { id: "page-2", sectionId: "section-1-2" },
                    ],
                }),
            );

            // Assert
            expect(
                errors.some((error) => error.includes("non-root section")),
            ).toBe(true);
        });

        it("reports a node naming an unknown nomenclature", () => {
            // Arrange
            const source = sourceWith({
                nodes: [
                    {
                        id: "concessionName",
                        fieldType: "text",
                        label: { bg: "Наименование", en: "Concession name" },
                    },
                    {
                        id: "grantor.address.municipality",
                        fieldType: "combobox",
                        label: { bg: "Община", en: "Municipality" },
                        nomenclature: {
                            source: "postcode" as never,
                        },
                    },
                    {
                        id: "grantor.address.settlement",
                        fieldType: "combobox",
                        label: { bg: "Град/село", en: "Settlement" },
                    },
                ],
            });

            // Act
            const { errors } = planBgDefinition(source, layoutWith());

            // Assert
            expect(
                errors.some((error) => error.includes("unknown nomenclature")),
            ).toBe(true);
        });

        it("reports a cascade source that is not a sibling", () => {
            // Arrange
            const source = sourceWith({
                nodes: [
                    {
                        id: "concessionName",
                        fieldType: "text",
                        label: { bg: "Наименование", en: "Concession name" },
                    },
                    {
                        id: "grantor.address.municipality",
                        fieldType: "combobox",
                        label: { bg: "Община", en: "Municipality" },
                        nomenclature: { source: "municipality" },
                    },
                    {
                        id: "grantor.address.settlement",
                        fieldType: "combobox",
                        label: { bg: "Град/село", en: "Settlement" },
                        // Lives in section-1-2 while the source lives in section-1.
                        nomenclature: {
                            source: "settlement",
                            cascadeFromNodeId: "concessionName",
                        },
                    },
                ],
            });

            // Act
            const { errors } = planBgDefinition(source, layoutWith());

            // Assert
            expect(
                errors.some((error) => error.includes("not a sibling")),
            ).toBe(true);
        });

        it("reports a label missing a locale", () => {
            // Arrange
            const source = sourceWith({
                nodes: [
                    {
                        id: "concessionName",
                        fieldType: "text",
                        label: { bg: "Наименование", en: "" },
                    },
                    {
                        id: "grantor.address.municipality",
                        fieldType: "combobox",
                        label: { bg: "Община", en: "Municipality" },
                        nomenclature: { source: "municipality" },
                    },
                    {
                        id: "grantor.address.settlement",
                        fieldType: "combobox",
                        label: { bg: "Град/село", en: "Settlement" },
                    },
                ],
            });

            // Act
            const { errors } = planBgDefinition(source, layoutWith());

            // Assert
            expect(
                errors.some((error) =>
                    error.includes("missing a label locale"),
                ),
            ).toBe(true);
        });

        it("reports a node placed in no section", () => {
            // Arrange
            const source = sourceWith({
                nodes: [
                    ...sourceWith().nodes,
                    {
                        id: "orphanField",
                        fieldType: "text",
                        label: { bg: "Сирак", en: "Orphan" },
                    },
                ],
            });

            // Act
            const { errors } = planBgDefinition(source, layoutWith());

            // Assert
            expect(
                errors.some((error) =>
                    error.includes("not placed in any section"),
                ),
            ).toBe(true);
        });

        it("reports two ids that collide once sanitized into one keyword", () => {
            // Arrange
            const source = sourceWith({
                nodes: [
                    ...sourceWith().nodes,
                    {
                        id: "grantor_address_municipality",
                        fieldType: "text",
                        label: { bg: "Сблъсък", en: "Collision" },
                    },
                ],
                sections: [
                    {
                        id: "section-1",
                        label: { bg: "Раздел", en: "Section" },
                        children: [
                            { node: "concessionName" },
                            { node: "grantor_address_municipality" },
                            {
                                section: {
                                    id: "section-1-2",
                                    label: { bg: "Адрес", en: "Address" },
                                    children: [
                                        {
                                            node: "grantor.address.municipality",
                                        },
                                        {
                                            node: "grantor.address.settlement",
                                        },
                                    ],
                                },
                            },
                        ],
                    },
                ],
            });

            // Act
            const { errors } = planBgDefinition(source, layoutWith());

            // Assert
            expect(
                errors.some((error) => error.includes("is claimed by both")),
            ).toBe(true);
        });

        it("reports a non-repeatable section declaring bindings", () => {
            // Arrange
            const source = repeatableBoundSource();
            const notRepeatable: BgDefinitionSource = {
                ...source,
                sections: [
                    {
                        id: "section-1",
                        label: { bg: "Секция", en: "Section" },
                        bindings: [
                            {
                                nodeId: "awardCriteria.criterion",
                                sourceId: "procedure.awardCriteriaNames",
                            },
                        ],
                        children: source.sections[0]?.children ?? [],
                    },
                ],
            };

            // Act
            const { errors, plan } = planBgDefinition(
                notRepeatable,
                repeatableBoundLayout(),
            );

            // Assert
            expect(plan).toBeNull();
            expect(
                errors.some((error) =>
                    error.includes("declares bindings but is not repeatable"),
                ),
            ).toBe(true);
        });

        it("reports a binding naming a node outside the bound group", () => {
            // Arrange
            const source = repeatableBoundSource();
            const outsider: BgDefinitionSource = {
                ...source,
                nodes: [
                    ...source.nodes,
                    {
                        id: "concessionName",
                        fieldType: "text",
                        label: { bg: "Наименование", en: "Name" },
                    },
                ],
                sections: [
                    {
                        id: "section-1",
                        label: { bg: "Секция", en: "Section" },
                        children: [
                            { node: "concessionName" },
                            {
                                section: {
                                    id: "awardCriteria",
                                    label: { bg: "Критерии", en: "Criteria" },
                                    repeatable: true,
                                    bindings: [
                                        {
                                            nodeId: "concessionName",
                                            sourceId:
                                                "procedure.concessionName",
                                        },
                                    ],
                                    children: [
                                        { node: "awardCriteria.criterion" },
                                        {
                                            node: "awardCriteria.relativeWeight",
                                        },
                                    ],
                                },
                            },
                        ],
                    },
                ],
            };

            // Act
            const { errors, plan } = planBgDefinition(
                outsider,
                repeatableBoundLayout(),
            );

            // Assert
            expect(plan).toBeNull();
            expect(
                errors.some((error) =>
                    error.includes("which is not one of its child nodes"),
                ),
            ).toBe(true);
        });
    });
});
