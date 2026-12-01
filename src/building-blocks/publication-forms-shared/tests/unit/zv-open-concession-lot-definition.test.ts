import { describe, expect, it } from "vitest";

import { bgProvider } from "../../application/providers/bg/bg-provider";
import { zvOpenConcessionLotV1 } from "../../application/providers/bg/definitions/generated/zv-open-concession-lot.v1.generated";
import {
    bgNodeLabelKeyword,
    bgRuleMessageKeyword,
    bgSectionLabelKeyword,
} from "../../application/providers/bg/plan-bg-definition";
import {
    answerKey,
    evaluatePublicationFormRules,
    type PublicationFormValidationIssue,
    parseAnswerKey,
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

const { schema, bindings, readOnlyNodeIds, pageLayout } = zvOpenConcessionLotV1;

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

function predicateFieldIds(
    predicate: VisibilityPredicate | undefined,
): string[] {
    const fieldIds = new Set<string>();

    if (predicate) {
        collectPredicateFieldIds(predicate, fieldIds);
    }

    return [...fieldIds];
}

// A scalar binding names its target through the answer key, a repeatable one
// through the column node id; normalized to node ids so a test can ask whether
// any binding serves a node at all.
function bindingTargetNodeIds(): readonly string[] {
    return bindings.map((binding) =>
        "nodeKey" in binding
            ? parseAnswerKey(binding.nodeKey).nodeId
            : binding.nodeId,
    );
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
    for (const rule of formSchema.rules ?? []) {
        predicates.push(rule.mustHold);
    }

    return predicates;
}

describe("zvOpenConcessionLotV1", () => {
    describe("success", () => {
        it("is registered under the law-named form key the routing switches on", () => {
            // Assert
            expect(zvOpenConcessionLotV1.formKey).toBe(
                BgPublicationFormKey.ZvOpenConcessionLot,
            );
            expect(zvOpenConcessionLotV1.version).toBe("v1");
            expect(zvOpenConcessionLotV1.title).toBe(
                "Формуляр за откриване на партида за предоставена концесия за добив на минерална вода",
            );
        });

        it("mints its keywords under the form key's own prefix", () => {
            // Act
            const nodeKeyword = bgNodeLabelKeyword(
                zvOpenConcessionLotV1.formKey,
                "grantor",
            );
            const sectionKeyword = bgSectionLabelKeyword(
                zvOpenConcessionLotV1.formKey,
                "2.2",
            );
            const ruleKeyword = bgRuleMessageKeyword(
                zvOpenConcessionLotV1.formKey,
                "waterIntakeFacilitiesRequired",
            );

            // Assert
            expect(nodeKeyword).toBe(
                "str_bg_form_zv_open_concession_lot_field_grantor",
            );
            expect(sectionKeyword).toBe(
                "str_bg_form_zv_open_concession_lot_section_2_2",
            );
            expect(ruleKeyword).toBe(
                "str_bg_form_zv_open_concession_lot_rule_waterIntakeFacilitiesRequired",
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

        it("addresses only real nodes from every predicate, gate and rule", () => {
            // Act
            const referenced = everyPredicate(schema).flatMap((predicate) =>
                predicateFieldIds(predicate),
            );

            // Assert
            expect(referenced.length).toBeGreaterThan(0);
            for (const fieldId of referenced) {
                expect(schema.nodes).toHaveProperty(fieldId);
            }
        });

        it("anchors each of its four rules to a real node", () => {
            // Assert
            expect((schema.rules ?? []).map((rule) => rule.ruleId)).toEqual([
                "depositLocationsRequired",
                "waterIntakeFacilitiesRequired",
                "entryIntoForceConditionsRequired",
                "otherInvestmentsRequired",
            ]);
            for (const rule of schema.rules ?? []) {
                expect(schema.nodes).toHaveProperty(
                    rule.anchorNodeId ?? "missing",
                );
            }
        });

        it("gives every keyword a single owner", () => {
            // Act
            const keywords = [
                ...Object.values(schema.nodes).map((node) => node.label),
                ...allSections().map((section) => section.label),
                ...(schema.rules ?? []).map((rule) => rule.messageKey),
            ];

            // Assert
            expect(new Set(keywords).size).toBe(keywords.length);
        });

        it("gives each of the record's four points its own page, with §4 tabbed by its four groupings", () => {
            // Assert
            expect(pageLayout.pages).toEqual([
                {
                    id: "page-1",
                    sectionId: "1",
                    tabSectionIds: [],
                },
                {
                    id: "page-2",
                    sectionId: "2",
                    tabSectionIds: [],
                },
                {
                    id: "page-3",
                    sectionId: "3",
                    tabSectionIds: [],
                },
                {
                    id: "page-4",
                    sectionId: "4",
                    tabSectionIds: ["4-a", "4-b", "4-c", "4-d"],
                },
            ]);
        });

        it("binds only the concession's name, the migrated flag and the grantor block, and locks each one", () => {
            // Arrange
            const expectedBoundNodeIds = [
                "concessionIsMigrated",
                "concessionName",
                "contractSigningAuthority.title",
                "grantor",
                "waterResourceOwnershipType",
            ];

            // Act
            const readOnlyFlaggedNodeIds = Object.entries(schema.nodes)
                .filter(([, node]) => node.readOnly)
                .map(([nodeId]) => nodeId);

            // Assert
            expect([...bindingTargetNodeIds()].sort()).toEqual(
                expectedBoundNodeIds,
            );
            expect(readOnlyFlaggedNodeIds.sort()).toEqual(expectedBoundNodeIds);
            expect([...readOnlyNodeIds].sort()).toEqual(expectedBoundNodeIds);
        });

        // ADR 0037: the register no longer keeps these for a ЗВ concession, so
        // the officer types them on the Формуляр.
        it("leaves every field the special-law register no longer holds to the author", () => {
            // Arrange
            const authorEnteredNodeIds = [
                "awardDecision.number",
                "awardDecision.date",
                "awardedParticipantRank",
                "awardedParticipantRankOtherExplanation",
                "concessionaireInfo.name",
                "concessionaireInfo.registrationData",
                "concessionContractInfo.signingDate",
                "concessionContractInfo.entryIntoForceDate",
                "concessionDuration.baseDurationMonths",
                "concessionRemuneration.annualMinimumAmountEurExclVat",
                "deposit.locations.settlement",
                "deposit.locations.municipality",
                "deposit.locations.district",
                "deposit.locations.nutsCode",
            ];

            // Assert
            for (const nodeId of authorEnteredNodeIds) {
                expect(schema.nodes[nodeId].readOnly).toBe(false);
                expect(readOnlyNodeIds).not.toContain(nodeId);
                expect(bindingTargetNodeIds()).not.toContain(nodeId);
            }
        });

        // The register already knows who owns the lot, so the grantor and the
        // ownership type bind from the creating concedent organization's type
        // and the officer cannot state a grantor that contradicts it.
        it("derives the grantor block and the ownership type from the concedent rather than asking the officer", () => {
            // Assert
            const grantorBinding = bindings.find(
                (binding) =>
                    "nodeKey" in binding &&
                    parseAnswerKey(binding.nodeKey).nodeId === "grantor",
            );
            const titleBinding = bindings.find(
                (binding) =>
                    "nodeKey" in binding &&
                    parseAnswerKey(binding.nodeKey).nodeId ===
                        "contractSigningAuthority.title",
            );
            const ownershipBinding = bindings.find(
                (binding) =>
                    "nodeKey" in binding &&
                    parseAnswerKey(binding.nodeKey).nodeId ===
                        "waterResourceOwnershipType",
            );
            expect(grantorBinding).toMatchObject({
                sourceId: "concedent.zvGrantorCode",
            });
            expect(titleBinding).toMatchObject({
                sourceId: "concession.zvContractSigningAuthorityTitle",
            });
            expect(ownershipBinding).toMatchObject({
                sourceId: "concedent.zvOwnershipTypeCode",
            });
        });

        it("picks the deposit's location from the nomenclatures across a district cascade", () => {
            // Act
            const locationNodeIds = sectionById(
                "deposit.locations",
            ).children.map((child) =>
                child.kind === "node" ? child.nodeId : "",
            );

            // Assert
            expect(locationNodeIds).toEqual([
                "deposit.locations.district",
                "deposit.locations.municipality",
                "deposit.locations.settlement",
                "deposit.locations.nutsCode",
            ]);
            for (const nodeId of locationNodeIds) {
                expect(schema.nodes[nodeId].fieldType).toBe("combobox");
            }
            expect(
                schema.nodes["deposit.locations.district"].nomenclature,
            ).toEqual({ source: "district" });
            expect(
                schema.nodes["deposit.locations.municipality"].nomenclature,
            ).toEqual({
                source: "municipality",
                cascadeFromNodeId: "deposit.locations.district",
            });
            expect(
                schema.nodes["deposit.locations.settlement"].nomenclature,
            ).toEqual({
                source: "settlement",
                cascadeFromNodeId: "deposit.locations.municipality",
            });
            expect(
                schema.nodes["deposit.locations.nutsCode"].nomenclature,
            ).toEqual({ source: "nuts" });
        });

        it("offers add and remove without a ceiling on every group, the deposit's locations included", () => {
            // Assert
            for (const sectionId of [
                "deposit.locations",
                "waterIntakeFacilities",
                "concessionContractInfo.entryIntoForceConditions",
                "investmentInfo.otherInvestments",
            ]) {
                expect(sectionById(sectionId).repeatable).toBe(true);
                expect(sectionById(sectionId).readOnly).toBeUndefined();
                expect(sectionById(sectionId).maxInstances).toBeUndefined();
            }
        });

        // The statutory subject is a seeded answer the seed's own overlay
        // locks, neither bound — there is no register column carrying the
        // statute's wording — nor preset, since a preset feeds only the
        // visibility pass and never a stored answer. The grantor's municipality
        // is likewise the seed's: the concedent profile keeps it refreshed.
        it("leaves the statutory subject and the grantor municipality to the seed rather than a binding or a preset", () => {
            // Assert
            for (const nodeId of [
                "concessionSubject",
                "grantor.municipality",
            ]) {
                expect(schema.nodes[nodeId].presetValue).toBeUndefined();
                expect(bindingTargetNodeIds()).not.toContain(nodeId);
                expect(schema.nodes[nodeId].readOnly).toBe(false);
                expect(readOnlyNodeIds).not.toContain(nodeId);
            }
        });

        // The municipality is a fact only a municipal grantor has, and the
        // grantor answer is bound, so the gate reads the register's own answer.
        it("asks for the municipality exactly while the bound grantor is a municipal council", () => {
            // Arrange
            const municipalGate = {
                op: "eq",
                field: {
                    id: "grantor",
                    absolute: false,
                },
                value: "municipalCouncil",
            };

            // Assert
            expect(
                schema.nodes["grantor.municipality"].constraints?.visibleWhen,
            ).toEqual(municipalGate);
            expect(
                schema.nodes["grantor.municipality"].constraints?.requiredWhen,
            ).toEqual(municipalGate);
        });

        // The entry-into-force date can be left empty — the contract may not
        // be in force yet at publication — and the checkbox is the author's
        // attestation that the omission is deliberate.
        it("offers the not-entered-into-force attestation exactly while the date is absent", () => {
            // Arrange
            const dateAbsentGate = {
                op: "absent",
                field: {
                    id: "concessionContractInfo.entryIntoForceDate",
                    absolute: false,
                },
            };

            // Assert
            expect(
                schema.nodes["concessionContractInfo.notEnteredIntoForce"]
                    .fieldType,
            ).toBe("checkbox");
            expect(
                schema.nodes["concessionContractInfo.notEnteredIntoForce"]
                    .constraints?.visibleWhen,
            ).toEqual(dateAbsentGate);
            expect(
                schema.nodes["concessionContractInfo.notEnteredIntoForce"]
                    .constraints?.requiredWhen,
            ).toEqual(dateAbsentGate);
        });

        // The deadline may stay empty exactly while the contract is not yet in
        // force; a known deadline before entry into force stays expressible
        // because only the required rule keys off the date.
        it("requires the full-utilization deadline exactly once the entry-into-force date is present", () => {
            // Assert
            const node =
                schema.nodes[
                    "extractionOperationalParameters.fullUtilizationDeadline"
                ];
            expect(node.constraints?.visibleWhen).toBeUndefined();
            expect(node.constraints?.required).toBeUndefined();
            expect(node.constraints?.requiredWhen).toEqual({
                op: "present",
                field: {
                    id: "concessionContractInfo.entryIntoForceDate",
                    absolute: false,
                },
            });
        });

        // Bounded to the register's own 35-year concession-duration ceiling
        // (MAX_CONTRACT_DURATION_MONTHS = 420 months): the deadline falls
        // within the concession's contract term.
        it("offers month/year selection on the full-utilization deadline up to 35 years out", () => {
            // Assert
            expect(
                schema.nodes[
                    "extractionOperationalParameters.fullUtilizationDeadline"
                ].constraints?.yearRange,
            ).toEqual({ toYearOffset: 35 });
        });

        // The ЗК notice's §4.11 shape: the amount when the remuneration is a
        // fixed sum, the format when it is not, each required exactly when the
        // other is empty.
        it("requires the one-off remuneration's amount and format as an either-or pair", () => {
            // Assert
            expect(
                schema.nodes[
                    "concessionRemuneration.oneTimePayment.amountEurExclVat"
                ].constraints?.requiredWhen,
            ).toEqual({
                op: "and",
                operands: [
                    {
                        op: "eq",
                        field: {
                            id: "concessionRemuneration.oneTimePayment",
                            absolute: false,
                        },
                        value: "yes",
                    },
                    {
                        op: "absent",
                        field: {
                            id: "concessionRemuneration.oneTimePayment.format",
                            absolute: false,
                        },
                    },
                ],
            });
            expect(
                schema.nodes["concessionRemuneration.oneTimePayment.format"]
                    .constraints?.requiredWhen,
            ).toEqual({
                op: "and",
                operands: [
                    {
                        op: "eq",
                        field: {
                            id: "concessionRemuneration.oneTimePayment",
                            absolute: false,
                        },
                        value: "yes",
                    },
                    {
                        op: "absent",
                        field: {
                            id: "concessionRemuneration.oneTimePayment.amountEurExclVat",
                            absolute: false,
                        },
                    },
                ],
            });
        });

        // O-1's resolution: an editable repeatable always materializes at least
        // one row, so "zero other investments" is expressed by the gate rather
        // than by an empty group.
        it("gates the optional other-investments group behind its own yes/no answer", () => {
            // Assert
            expect(
                sectionById("investmentInfo.otherInvestments").visibleWhen,
            ).toEqual({
                op: "eq",
                field: {
                    id: "investmentInfo.hasOtherInvestments",
                    absolute: false,
                },
                value: "yes",
            });
            expect(
                schema.nodes["investmentInfo.hasOtherInvestments"].constraints
                    ?.required,
            ).toBe(true);
        });
    });
});

describe("bgProvider.listForms", () => {
    describe("success", () => {
        it("advertises the ЗВ open-lot form, which is what opens the create affordance", async () => {
            // Act
            const forms = await bgProvider.listForms();

            // Assert
            expect(forms).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        formKey: BgPublicationFormKey.ZvOpenConcessionLot,
                        providerVersion: "v1",
                    }),
                ]),
            );
        });
    });
});

describe("evaluatePublicationFormRules for «За концесионер е определен»", () => {
    const checkedAt = "2026-01-01T00:00:00.000Z";

    function issuesFor(
        values: Record<string, string>,
    ): readonly PublicationFormValidationIssue[] {
        return evaluatePublicationFormRules(
            schema,
            {
                formKey: zvOpenConcessionLotV1.formKey,
                providerVersion: zvOpenConcessionLotV1.version,
                values: Object.fromEntries(
                    Object.entries(values).map(([nodeId, value]) => [
                        answerKey(nodeId),
                        value,
                    ]),
                ),
                repeatableInstances: {},
            },
            checkedAt,
        ).issues.filter((issue) =>
            issue.nodeKey?.startsWith("awardedParticipantRank"),
        );
    }

    describe("success", () => {
        it("leaves the rank and its explanation to the author while binding the hidden migrated flag the rule reads", () => {
            // Act
            const sourceIdsByNodeId = new Map(
                bindings.flatMap((binding) =>
                    "nodeKey" in binding && "sourceId" in binding
                        ? [
                              [
                                  parseAnswerKey(binding.nodeKey).nodeId,
                                  binding.sourceId,
                              ] as const,
                          ]
                        : [],
                ),
            );

            // Assert
            expect(sourceIdsByNodeId.has("awardedParticipantRank")).toBe(false);
            expect(
                sourceIdsByNodeId.has("awardedParticipantRankOtherExplanation"),
            ).toBe(false);
            expect(schema.nodes.awardedParticipantRank.readOnly).toBe(false);
            expect(
                schema.nodes.awardedParticipantRankOtherExplanation.readOnly,
            ).toBe(false);
            expect(sourceIdsByNodeId.get("concessionIsMigrated")).toBe(
                "concession.isMigratedCode",
            );
            expect(schema.nodes.concessionIsMigrated.hidden).toBe(true);
        });

        it("rejects «Друго» for a concession that is not migrated", () => {
            // Act
            const issues = issuesFor({
                concessionIsMigrated: "no",
                awardedParticipantRank: "other",
                awardedParticipantRankOtherExplanation: "По стария регистър",
            });

            // Assert
            expect(issues.map((issue) => issue.ruleId)).toEqual([
                "constraint.option",
            ]);
        });

        it("accepts «Друго» with its explanation for a migrated concession", () => {
            // Act
            const issues = issuesFor({
                concessionIsMigrated: "yes",
                awardedParticipantRank: "other",
                awardedParticipantRankOtherExplanation: "По стария регистър",
            });

            // Assert
            expect(issues).toEqual([]);
        });

        it("requires the explanation while «Друго» is chosen", () => {
            // Act
            const issues = issuesFor({
                concessionIsMigrated: "yes",
                awardedParticipantRank: "other",
            });

            // Assert
            expect(issues).toEqual([
                expect.objectContaining({
                    nodeKey: answerKey(
                        "awardedParticipantRankOtherExplanation",
                    ),
                    ruleId: "constraint.required",
                }),
            ]);
        });

        it("asks for no explanation beside a ranked participant", () => {
            // Act
            const issues = issuesFor({
                concessionIsMigrated: "no",
                awardedParticipantRank: "secondRanked",
            });

            // Assert
            expect(issues).toEqual([]);
        });
    });
});

describe("evaluatePublicationFormRules for «Срок на концесията»", () => {
    const checkedAt = "2026-01-01T00:00:00.000Z";
    const durationNodeId = "concessionDuration.baseDurationMonths";

    function durationIssuesFor(
        concessionIsMigrated: string,
    ): readonly PublicationFormValidationIssue[] {
        return evaluatePublicationFormRules(
            schema,
            {
                formKey: zvOpenConcessionLotV1.formKey,
                providerVersion: zvOpenConcessionLotV1.version,
                values: {
                    [answerKey("concessionIsMigrated")]: concessionIsMigrated,
                },
                repeatableInstances: {},
            },
            checkedAt,
        ).issues.filter((issue) => issue.nodeKey === answerKey(durationNodeId));
    }

    describe("success", () => {
        it("requires the duration for a concession that is not migrated", () => {
            // Act
            const issues = durationIssuesFor("no");

            // Assert
            expect(issues.map((issue) => issue.ruleId)).toEqual([
                "constraint.required",
            ]);
        });

        it("leaves the duration optional for a migrated concession", () => {
            // Act
            const issues = durationIssuesFor("yes");

            // Assert
            expect(issues).toEqual([]);
        });
    });
});
