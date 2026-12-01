import { describe, expect, it } from "vitest";

import { bgProvider } from "../../application/providers/bg/bg-provider";
import { zpbOpenConcessionLotV1 } from "../../application/providers/bg/definitions/generated/zpb-open-concession-lot.v1.generated";
import {
    bgNodeLabelKeyword,
    bgRuleMessageKeyword,
    bgSectionLabelKeyword,
} from "../../application/providers/bg/plan-bg-definition";
import {
    buildPublicationFormPrintModel,
    type PublicationFormPrintSection,
} from "../../documents/publication-form-print-model";
import { parseAnswerKey } from "../../domain";
import { BgPublicationFormKey } from "../../domain/bg-form-keys";
import type { PublicationFormAnswers } from "../../domain/publication-form-answers";
import type {
    PublicationFormSchema,
    PublicationFormSection,
} from "../../domain/publication-form-schema";
import {
    collectPredicateFieldIds,
    type VisibilityPredicate,
} from "../../domain/publication-form-visibility";

const { schema, bindings, readOnlyNodeIds, pageLayout } =
    zpbOpenConcessionLotV1;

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

function depositLocationAnswers(location: {
    readonly district: string;
    readonly municipality: string;
    readonly settlement: string;
    readonly nutsCode: string;
}): PublicationFormAnswers {
    return {
        formKey: schema.formKey,
        providerVersion: schema.providerVersion,
        values: {
            "deposit.locations.district#0.0": location.district,
            "deposit.locations.municipality#0.0": location.municipality,
            "deposit.locations.settlement#0.0": location.settlement,
            "deposit.locations.nutsCode#0.0": location.nutsCode,
        },
        repeatableInstances: { "deposit.locations#0": 1 },
    };
}

function findPrintedRows(
    sections: readonly PublicationFormPrintSection[],
    nodeIdPrefix: string,
): Record<string, string> {
    return Object.fromEntries(
        sections.flatMap((section) => [
            ...section.rows
                .filter((row) => row.nodeId.startsWith(nodeIdPrefix))
                .map((row) => [row.nodeId, row.value]),
            ...Object.entries(findPrintedRows(section.sections, nodeIdPrefix)),
        ]),
    );
}

function printedDepositLocation(
    answers: PublicationFormAnswers,
): Record<string, string> {
    const model = buildPublicationFormPrintModel({
        title: "Формуляр",
        schema,
        answers,
        translate: (key) => key,
        locale: "bg",
    });

    return findPrintedRows(model.sections, "deposit.locations.");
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

describe("zpbOpenConcessionLotV1", () => {
    describe("success", () => {
        it("is registered under the law-named form key the routing switches on", () => {
            // Assert
            expect(zpbOpenConcessionLotV1.formKey).toBe(
                BgPublicationFormKey.ZpbOpenConcessionLot,
            );
            expect(zpbOpenConcessionLotV1.version).toBe("v1");
            expect(zpbOpenConcessionLotV1.title).toBe(
                "Формуляр за откриване на партида на концесия за добив на подземни богатства, предоставена по реда на Закона за подземните богатства",
            );
        });

        it("mints its keywords under the form key's own prefix", () => {
            // Act
            const nodeKeyword = bgNodeLabelKeyword(
                zpbOpenConcessionLotV1.formKey,
                "grantor",
            );
            const sectionKeyword = bgSectionLabelKeyword(
                zpbOpenConcessionLotV1.formKey,
                "2.2.2",
            );
            const ruleKeyword = bgRuleMessageKeyword(
                zpbOpenConcessionLotV1.formKey,
                "depositLocationsRequired",
            );

            // Assert
            expect(nodeKeyword).toBe(
                "str_bg_form_zpb_open_concession_lot_field_grantor",
            );
            expect(sectionKeyword).toBe(
                "str_bg_form_zpb_open_concession_lot_section_2_2_2",
            );
            expect(ruleKeyword).toBe(
                "str_bg_form_zpb_open_concession_lot_rule_depositLocationsRequired",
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
                "depositSectionsRequired",
                "consortiumMembersRequired",
                "entryIntoForceConditionsRequired",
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

        it("gives each of the record's two points its own page, with §2 tabbed by its four groupings", () => {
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
                    tabSectionIds: ["2-a", "2-b", "2-c", "2-d"],
                },
            ]);
        });

        it("binds only the concession's name and the migrated flag, and locks both", () => {
            // Arrange
            const expectedBoundNodeIds = [
                "concessionIsMigrated",
                "concessionName",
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
            expect(
                bindings.map((binding) =>
                    "sourceId" in binding ? binding.sourceId : "",
                ),
            ).toEqual([
                "concession.concessionName",
                "concession.isMigratedCode",
            ]);
        });

        // ADR 0037: the register no longer keeps these for a ЗПБ concession,
        // so the officer types them on the Формуляр.
        it("leaves every field the special-law register no longer holds to the author", () => {
            // Arrange
            const authorEnteredNodeIds = [
                "grantorConcessionDecision.number",
                "grantorConcessionDecision.date",
                "concessionaireInfo.name",
                "concessionaireInfo.registrationData",
                "concessionaireInfo.nationality",
                "concessionaireInfo.participationForm",
                "concessionContractInfo.signingDate",
                "concessionContractInfo.entryIntoForceDate",
                "concessionDuration.contractDurationMonths",
                "concessionPayment.minimumAnnualPayment.amountEurExclVat",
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

        it("prints the deposit's location by its nomenclature names", () => {
            // Arrange
            const answers = depositLocationAnswers({
                district: "BGS",
                municipality: "BGS01",
                settlement: "019ee082-1de7-700c-b8a8-788bc69aef6a",
                nutsCode: "BG341",
            });

            // Act
            const printed = printedDepositLocation(answers);

            // Assert
            expect(printed).toEqual({
                "deposit.locations.district": "Бургас",
                "deposit.locations.municipality": "Айтос",
                "deposit.locations.settlement": "гр.  Айтос",
                "deposit.locations.nutsCode": "BG341 — Бургас",
            });
        });

        it("prints the names a Формуляр published while its locations were bound text holds as they are", () => {
            // Arrange
            const answers = depositLocationAnswers({
                district: "Бургас",
                municipality: "Айтос",
                settlement: "с.  Дрянковец",
                nutsCode: "BG",
            });

            // Act
            const printed = printedDepositLocation(answers);

            // Assert
            expect(printed).toMatchObject({
                "deposit.locations.district": "Бургас",
                "deposit.locations.municipality": "Айтос",
                "deposit.locations.settlement": "с.  Дрянковец",
            });
        });

        it("offers add and remove without a ceiling on every group, the deposit's locations included", () => {
            // Assert
            for (const sectionId of [
                "deposit.locations",
                "deposit.sections",
                "concessionaireInfo.consortiumMembers",
                "concessionContractInfo.entryIntoForceConditions",
            ]) {
                expect(sectionById(sectionId).repeatable).toBe(true);
                expect(sectionById(sectionId).readOnly).toBeUndefined();
                expect(sectionById(sectionId).maxInstances).toBeUndefined();
            }
        });

        // The statutory constants are seeded answers the seed's own overlay
        // locks, neither bound — there is no register column carrying the
        // statute's wording — nor preset, since a preset feeds only the
        // visibility pass and never a stored answer.
        it("leaves the three statutory constants to the seed rather than a binding or a preset", () => {
            // Assert
            for (const nodeId of [
                "grantor",
                "contractSigningAuthority.title",
                "concessionSubject",
            ]) {
                expect(schema.nodes[nodeId].presetValue).toBeUndefined();
                expect(bindingTargetNodeIds()).not.toContain(nodeId);
                expect(schema.nodes[nodeId].readOnly).toBe(false);
                expect(readOnlyNodeIds).not.toContain(nodeId);
            }
        });

        // Deep geothermal resources and mining waste are the two groups the
        // specification exempts from naming a concrete resource type.
        it("asks for the resource type only for the six non-exempt resource groups", () => {
            // Arrange
            const nonExemptGroupsGate = {
                op: "in",
                field: {
                    id: "subsurfaceResourceGroup",
                    absolute: false,
                },
                values: [
                    "metallicMinerals",
                    "nonMetallicIndustrialMinerals",
                    "oilAndGas",
                    "solidFuels",
                    "constructionMaterials",
                    "rockFacingMaterials",
                ],
            };

            // Assert
            expect(
                schema.nodes.subsurfaceResourceType.constraints?.visibleWhen,
            ).toEqual(nonExemptGroupsGate);
            expect(
                schema.nodes.subsurfaceResourceType.constraints?.requiredWhen,
            ).toEqual(nonExemptGroupsGate);
        });

        // A deep-geothermal concession owes no minimum annual payment even when
        // a payment is due, so the amount is required only for the other
        // groups.
        it("requires the minimum annual payment only when one is due and the group is not deep geothermal", () => {
            // Assert
            expect(
                schema.nodes[
                    "concessionPayment.minimumAnnualPayment.amountEurExclVat"
                ].constraints?.requiredWhen,
            ).toEqual({
                op: "and",
                operands: [
                    {
                        op: "eq",
                        field: {
                            id: "concessionPayment.isDue",
                            absolute: false,
                        },
                        value: "yes",
                    },
                    {
                        op: "ne",
                        field: {
                            id: "subsurfaceResourceGroup",
                            absolute: false,
                        },
                        value: "deepGeothermalResources",
                    },
                ],
            });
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
    });
});

describe("bgProvider.listForms", () => {
    describe("success", () => {
        it("advertises the ЗПБ open-lot form, which is what opens the create affordance", async () => {
            // Act
            const forms = await bgProvider.listForms();

            // Assert
            expect(forms).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        formKey: BgPublicationFormKey.ZpbOpenConcessionLot,
                        providerVersion: "v1",
                    }),
                ]),
            );
        });
    });
});
