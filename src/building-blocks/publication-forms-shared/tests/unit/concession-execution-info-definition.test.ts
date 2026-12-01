import { describe, expect, it } from "vitest";

import { bgProvider } from "../../application/providers/bg/bg-provider";
import { concessionExecutionInfoV1 } from "../../application/providers/bg/definitions/generated/concession-execution-info.v1.generated";
import {
    bgNodeLabelKeyword,
    bgPageTitleKeyword,
    bgSectionLabelKeyword,
} from "../../application/providers/bg/plan-bg-definition";
import {
    answerKey,
    isSectionVisibleForAnswers,
    type PublicationFormAnswers,
    parseAnswerKey,
    selectVisibleChildSections,
    selectVisibleRootSections,
    validatePageLayout,
} from "../../domain";
import { BgPublicationFormKey } from "../../domain/bg-form-keys";
import type {
    PublicationFormSchema,
    PublicationFormSection,
} from "../../domain/publication-form-schema";
import {
    collectPredicateFieldIds,
    type VisibilityPredicate,
} from "../../domain/publication-form-visibility";

const { formKey, schema, bindings, readOnlyNodeIds, pageLayout } =
    concessionExecutionInfoV1;

const rootInstancePath = "0";

const everyLaw = ["ZK", "ZUCHK", "ZPB", "ZV"] as const;

function answersFor(
    values: Readonly<Record<string, string>> = {},
): PublicationFormAnswers {
    return {
        formKey,
        providerVersion: concessionExecutionInfoV1.version,
        values: Object.fromEntries(
            Object.entries(values).map(([nodeId, value]) => [
                answerKey(nodeId),
                value,
            ]),
        ),
        repeatableInstances: {},
    };
}

function eachSection(
    sections: readonly PublicationFormSection[],
    visit: (section: PublicationFormSection) => void,
): void {
    for (const section of sections) {
        visit(section);
        eachSection(
            section.children
                .filter((child) => child.kind === "section")
                .map((child) => child.section),
            visit,
        );
    }
}

function allSections(): readonly PublicationFormSection[] {
    const collected: PublicationFormSection[] = [];
    eachSection(schema.sections, (section) => collected.push(section));

    return collected;
}

function sectionById(sectionId: string): PublicationFormSection {
    const found = allSections().find((section) => section.id === sectionId);

    if (!found) {
        throw new Error(`Section "${sectionId}" is not in the definition.`);
    }

    return found;
}

function everyPredicate(
    formSchema: PublicationFormSchema,
): readonly VisibilityPredicate[] {
    const predicates: VisibilityPredicate[] = [];

    for (const node of Object.values(formSchema.nodes)) {
        if (node.constraints?.visibleWhen) {
            predicates.push(node.constraints.visibleWhen);
        }

        if (node.constraints?.requiredWhen) {
            predicates.push(node.constraints.requiredWhen);
        }
    }
    eachSection(formSchema.sections, (section) => {
        if (section.visibleWhen) {
            predicates.push(section.visibleWhen);
        }
    });

    return predicates;
}

function predicateFieldIds(predicate: VisibilityPredicate): string[] {
    const fieldIds = new Set<string>();
    collectPredicateFieldIds(predicate, fieldIds);

    return [...fieldIds];
}

function visibleRootIds(law: string): string[] {
    return selectVisibleRootSections(
        schema,
        answersFor({ concessionLaw: law }),
    ).map((section) => section.id);
}

function visibleExecutionTabIds(law: string): string[] {
    return selectVisibleChildSections(
        sectionById("execution-a"),
        answersFor({ concessionLaw: law }),
        rootInstancePath,
    ).map((section) => section.id);
}

describe("concessionExecutionInfoV1", () => {
    describe("success", () => {
        it("is registered under the one form key every concession law files under", () => {
            // Assert
            expect(formKey).toBe(BgPublicationFormKey.ConcessionExecutionInfo);
            expect(concessionExecutionInfoV1.version).toBe("v1");
            expect(concessionExecutionInfoV1.title).toBe(
                "Информация за изпълнение на концесионен договор",
            );
        });

        it("mints its keywords under the underscored form prefix", () => {
            // Act
            const nodeKeyword = bgNodeLabelKeyword(formKey, "grantor.type");
            const sectionKeyword = bgSectionLabelKeyword(
                formKey,
                "entryConditions",
            );
            const pageKeyword = bgPageTitleKeyword(formKey, "execution-a");

            // Assert
            expect(nodeKeyword).toBe(
                "str_bg_form_concession_execution_info_field_grantor_type",
            );
            expect(sectionKeyword).toBe(
                "str_bg_form_concession_execution_info_section_entryConditions",
            );
            expect(pageKeyword).toBe(
                "str_bg_form_concession_execution_info_page_execution_a",
            );
        });

        it("places every node in exactly one section", () => {
            // Act
            const placements = new Map<string, number>();
            eachSection(schema.sections, (section) => {
                for (const child of section.children) {
                    if (child.kind === "node") {
                        placements.set(
                            child.nodeId,
                            (placements.get(child.nodeId) ?? 0) + 1,
                        );
                    }
                }
            });

            // Assert
            expect([...placements.keys()].sort()).toEqual(
                Object.keys(schema.nodes).sort(),
            );
            expect([...placements.values()].every((count) => count === 1)).toBe(
                true,
            );
        });

        it("addresses only real nodes from every predicate and gate, and needs no form-level rule", () => {
            // Act
            const referenced =
                everyPredicate(schema).flatMap(predicateFieldIds);

            // Assert
            expect(referenced.length).toBeGreaterThan(0);
            for (const fieldId of referenced) {
                expect(schema.nodes).toHaveProperty(fieldId);
            }
            expect(schema.rules).toBeUndefined();
        });

        it("gives every keyword a single owner", () => {
            // Act
            const keywords = [
                ...Object.values(schema.nodes).map((node) => node.label),
                ...allSections().map((section) => section.label),
                ...pageLayout.pages.map((page) => page.titleKey),
            ];

            // Assert
            expect(new Set(keywords).size).toBe(keywords.length);
        });

        it("lays out the eight pages of the specification over its root sections", () => {
            // Assert
            expect(validatePageLayout(schema, pageLayout)).toEqual([]);
            expect(
                pageLayout.pages.map((page) => [
                    page.id,
                    page.sectionId,
                    page.tabSectionIds,
                ]),
            ).toEqual([
                ["parties", "parties", []],
                [
                    "execution-a",
                    "execution-a",
                    [
                        "entryConditions",
                        "objectTransfer",
                        "construction",
                        "services",
                        "businessActivities",
                        "mining",
                        "mineralWater",
                        "blackSeaCoast",
                    ],
                ],
                [
                    "execution-b",
                    "execution-b",
                    [
                        "investmentProgram",
                        "concessionPayment",
                        "interest",
                        "penalties",
                    ],
                ],
                [
                    "execution-c",
                    "execution-c",
                    [
                        "guarantees",
                        "otherSecurities",
                        "breaches",
                        "grantorPayment",
                    ],
                ],
                ["financial-report", "4", []],
                ["contract-amendment", "5", []],
                ["exclusion-ground", "6", []],
                ["closing", "closing", []],
            ]);
        });

        // The law reaches the form as a value the predicates can read, never as
        // an input: hidden from the editor, locked by its binding, and left out
        // of validation.
        it("binds the hidden law node, the year and Section I, and locks nothing else", () => {
            // Act
            const scalarBoundNodeIds = bindings
                .flatMap((binding) =>
                    "nodeKey" in binding
                        ? [parseAnswerKey(binding.nodeKey).nodeId]
                        : [],
                )
                .sort();
            const readOnlyFlaggedNodeIds = Object.values(schema.nodes)
                .filter((node) => node.readOnly)
                .map((node) => node.id)
                .sort();

            // Assert
            const boundNodeIds = [
                "concessionLaw",
                "grantor.name",
                "grantor.type",
                "reportingYear",
            ];
            expect(scalarBoundNodeIds).toEqual(boundNodeIds);
            expect(readOnlyFlaggedNodeIds).toEqual(boundNodeIds);
            expect([...readOnlyNodeIds].sort()).toEqual(boundNodeIds);
            expect(
                bindings.filter((binding) => "sectionId" in binding),
            ).toEqual([]);
            expect(schema.nodes.concessionLaw.hidden).toBe(true);
            expect(
                bindings.find(
                    (binding) =>
                        "nodeKey" in binding &&
                        binding.nodeKey === answerKey("concessionLaw"),
                ),
            ).toMatchObject({ sourceId: "concession.lawCode" });
            expect(
                bindings.find(
                    (binding) =>
                        "nodeKey" in binding &&
                        binding.nodeKey === answerKey("grantor.name"),
                ),
            ).toMatchObject({ sourceId: "concession.concedentName" });
        });

        it.each([
            [
                "ZK",
                [
                    "parties",
                    "execution-a",
                    "execution-b",
                    "execution-c",
                    "4",
                    "5",
                    "6",
                    "closing",
                ],
            ],
            [
                "ZUCHK",
                [
                    "parties",
                    "execution-a",
                    "execution-b",
                    "execution-c",
                    "5",
                    "closing",
                ],
            ],
            [
                "ZPB",
                [
                    "parties",
                    "execution-a",
                    "execution-b",
                    "execution-c",
                    "5",
                    "closing",
                ],
            ],
            [
                "ZV",
                [
                    "parties",
                    "execution-a",
                    "execution-b",
                    "execution-c",
                    "5",
                    "closing",
                ],
            ],
        ])(
            "shows the financial report and the exclusion ground pages only under ЗК (%s)",
            (law, expectedRootIds) => {
                // Assert
                expect(visibleRootIds(law)).toEqual(expectedRootIds);
            },
        );

        it.each([
            [
                "ZK",
                [
                    "entryConditions",
                    "objectTransfer",
                    "construction",
                    "services",
                    "businessActivities",
                ],
            ],
            ["ZUCHK", ["entryConditions", "objectTransfer", "blackSeaCoast"]],
            ["ZPB", ["entryConditions", "objectTransfer", "mining"]],
            ["ZV", ["entryConditions", "objectTransfer", "mineralWater"]],
        ])(
            "offers each law exactly the performance tabs the specification assigns it (%s)",
            (law, expectedTabIds) => {
                // Assert
                expect(visibleExecutionTabIds(law)).toEqual(expectedTabIds);
            },
        );

        it("hides every law-gated section until the law is bound", () => {
            // Act
            const rootIds = selectVisibleRootSections(schema, answersFor()).map(
                (section) => section.id,
            );
            const tabIds = selectVisibleChildSections(
                sectionById("execution-a"),
                answersFor(),
                rootInstancePath,
            ).map((section) => section.id);

            // Assert
            expect(rootIds).not.toContain("4");
            expect(rootIds).not.toContain("6");
            expect(tabIds).toEqual(["entryConditions", "objectTransfer"]);
            for (const law of everyLaw) {
                expect(
                    schema.nodes.concessionLaw.constraints?.visibleWhen,
                ).toBeUndefined();
                expect(visibleRootIds(law)).toContain("execution-a");
            }
        });

        // An editable repeatable always materializes one row and the rows have
        // required fields, so each group sits behind a yes/no gate: zero rows
        // is a legitimate answer, given by answering the gate.
        it.each([
            ["construction.items", "construction.applicable", "applicable"],
            ["services.items", "services.applicable", "applicable"],
            [
                "businessActivities.items",
                "businessActivities.applicable",
                "applicable",
            ],
            ["mining.extractedResources", "mining.performed", "yes"],
            ["guarantees.other", "guarantees.hasOther", "yes"],
            ["otherSecurities.items", "otherSecurities.exists", "yes"],
            ["breaches.items", "breaches.exists", "yes"],
            [
                "contractAmendment.agreements",
                "contractAmendment.hasAgreements",
                "yes",
            ],
        ])(
            "materializes the %s group only once its gate %s is answered",
            (sectionId, gateNodeId, openingValue) => {
                // Arrange
                const section = sectionById(sectionId);

                // Assert
                expect(section.repeatable).toBe(true);
                expect(section.readOnly).toBeUndefined();
                expect(section.maxInstances).toBeUndefined();
                expect(section.visibleWhen).toEqual({
                    op: "eq",
                    field: { id: gateNodeId, absolute: false },
                    value: openingValue,
                });
                expect(schema.nodes[gateNodeId].fieldType).toBe("radio");
                expect(
                    isSectionVisibleForAnswers(
                        section,
                        answersFor(),
                        rootInstancePath,
                    ),
                ).toBe(false);
                expect(
                    isSectionVisibleForAnswers(
                        section,
                        answersFor({ [gateNodeId]: openingValue }),
                        rootInstancePath,
                    ),
                ).toBe(true);
            },
        );

        // The specification's two mutually exclusive pairs are one choice each,
        // so the form can answer neither "both" nor "neither".
        it("folds each mutually exclusive pair of the specification into one radio", () => {
            // Assert
            expect(
                schema.nodes["termination.kind"].options?.map(
                    (option) => option.value,
                ),
            ).toEqual(["expired", "early"]);
            expect(
                schema.nodes["financialReport.resultKind"].options?.map(
                    (option) => option.value,
                ),
            ).toEqual(["profit", "loss"]);
            for (const nodeId of [
                "financialReport.taxableProfitCurrentYear",
                "financialReport.netProfitCurrentYear",
            ]) {
                expect(schema.nodes[nodeId].constraints?.visibleWhen).toEqual({
                    op: "eq",
                    field: {
                        id: "financialReport.resultKind",
                        absolute: false,
                    },
                    value: "profit",
                });
            }
            expect(
                schema.nodes["financialReport.lossCurrentYear"].constraints
                    ?.visibleWhen,
            ).toEqual({
                op: "eq",
                field: { id: "financialReport.resultKind", absolute: false },
                value: "loss",
            });
        });

        it("asks how an exclusion ground was established as soon as any of 6.1–6.3 is answered yes", () => {
            // Arrange
            const detectedBy = schema.nodes["exclusionGround.detectedBy"];

            // Assert
            expect(detectedBy.constraints?.visibleWhen).toBeUndefined();
            expect(detectedBy.constraints?.required).toBeUndefined();
            expect(detectedBy.constraints?.requiredWhen).toEqual({
                op: "or",
                operands: [
                    "exclusionGround.concessionaire.exists",
                    "exclusionGround.subcontractor.exists",
                    "exclusionGround.thirdParty.exists",
                ].map((id) => ({
                    op: "eq",
                    field: { id, absolute: false },
                    value: "yes",
                })),
            });
        });

        // A loss-making year has a negative rate of return; every other number
        // on the form is a sum, a quantity or a count of months.
        it("lets the two rates of return go negative while every other number stays non-negative", () => {
            // Arrange
            const rateNodeIds = [
                "financialReport.modelReturnRate",
                "financialReport.actualReturnRate",
            ];

            // Act
            const otherNumberNodeIds = Object.values(schema.nodes)
                .filter((node) => node.fieldType === "number")
                .map((node) => node.id)
                .filter(
                    (nodeId) =>
                        !rateNodeIds.includes(nodeId) &&
                        nodeId !== "reportingYear",
                );

            // Assert
            expect(otherNumberNodeIds.length).toBeGreaterThan(30);
            for (const nodeId of rateNodeIds) {
                expect(schema.nodes[nodeId].constraints?.min).toBeUndefined();
            }
            for (const nodeId of otherNumberNodeIds) {
                expect(schema.nodes[nodeId].constraints?.min).toBe(0);
            }
        });
    });
});

describe("bgProvider.listForms", () => {
    describe("success", () => {
        it("advertises the execution-info form at the version the create use case pins", async () => {
            // Act
            const forms = await bgProvider.listForms();

            // Assert
            expect(forms).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        formKey: BgPublicationFormKey.ConcessionExecutionInfo,
                        providerVersion: "v1",
                    }),
                ]),
            );
        });
    });
});
