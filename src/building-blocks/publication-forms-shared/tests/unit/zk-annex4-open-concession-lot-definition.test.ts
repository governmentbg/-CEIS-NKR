import { describe, expect, it } from "vitest";

import { bgProvider } from "../../application/providers/bg/bg-provider";
import { zkAnnex4OpenConcessionLotV1 } from "../../application/providers/bg/definitions/generated/zk-annex4-open-concession-lot.v1.generated";
import { parseAnswerKey } from "../../domain";
import { BgPublicationFormKey } from "../../domain/bg-form-keys";
import type {
    PublicationFormSchema,
    PublicationFormSection,
} from "../../domain/publication-form-schema";
import {
    collectPredicateFieldIds,
    type VisibilityPredicate,
} from "../../domain/publication-form-visibility";

const { schema, bindings, readOnlyNodeIds, pageLayout } =
    zkAnnex4OpenConcessionLotV1;

const legacySubjects = [
    "legacyUseZk2018",
    "legacyConstructionZk2006",
    "legacyServicesZk2006",
    "legacySpecialUseStatePropertyZk1995",
    "legacySpecialUseMunicipalPropertyZos",
];

const migratedConcessionPredicate: VisibilityPredicate = {
    op: "eq",
    field: { id: "concessionIsMigrated", absolute: true },
    value: "yes",
};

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
    for (const rule of formSchema.rules ?? []) {
        predicates.push(rule.mustHold);
    }

    return predicates;
}

describe("zkAnnex4OpenConcessionLotV1", () => {
    describe("success", () => {
        it("is registered under the open-lot form key the routing switches on", () => {
            // Assert
            expect(zkAnnex4OpenConcessionLotV1.formKey).toBe(
                BgPublicationFormKey.ZkAnnex4OpenConcessionLot,
            );
            expect(zkAnnex4OpenConcessionLotV1.version).toBe("v1");
            expect(zkAnnex4OpenConcessionLotV1.title).toBe(
                "Формуляр с основни данни за концесия по Приложение № 4 към чл. 26 от ЗК",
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
            const referenced = everyPredicate(schema).flatMap((predicate) => {
                const fieldIds = new Set<string>();
                collectPredicateFieldIds(predicate, fieldIds);

                return [...fieldIds];
            });

            // Assert
            expect(referenced.length).toBeGreaterThan(0);
            for (const fieldId of referenced) {
                expect(schema.nodes).toHaveProperty(fieldId);
            }
        });

        it("anchors each of its five rules to a real node", () => {
            // Assert
            expect((schema.rules ?? []).map((rule) => rule.ruleId)).toEqual([
                "exceptionGroundRequired",
                "controlledEntityConditionsConfirmed",
                "publicAuthoritiesCooperationConditionsConfirmed",
                "subcontractedActivitiesRequired",
                "thirdPartiesRequired",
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

        it("gives each of the four groupings its own page, tabbed by the specification's sections", () => {
            // Assert
            expect(pageLayout.pages).toEqual([
                {
                    id: "page-1",
                    sectionId: "basic",
                    tabSectionIds: ["1-a", "1-b", "1-c"],
                },
                {
                    id: "page-2",
                    sectionId: "subject",
                    tabSectionIds: ["2-a", "2-b"],
                },
                {
                    id: "page-3",
                    sectionId: "contract",
                    tabSectionIds: ["3-a", "3-b"],
                },
                {
                    id: "page-4",
                    sectionId: "parties",
                    tabSectionIds: ["4-a", "4-b"],
                },
            ]);
        });

        // A concession under Приложение № 4 has no procedure, so no answer may
        // be read from one.
        it("binds nothing from a procedure", () => {
            // Assert
            for (const binding of bindings) {
                expect(
                    "sourceId" in binding ? binding.sourceId : "",
                ).not.toMatch(/^procedure\./);
            }
        });

        it("binds and locks every field the register answers, and leaves the rest to the author", () => {
            // Act
            const scalarBoundNodeIds = bindings.flatMap((binding) =>
                "nodeKey" in binding
                    ? [parseAnswerKey(binding.nodeKey).nodeId]
                    : [],
            );

            // Assert
            expect(scalarBoundNodeIds.sort()).toEqual(
                [
                    "concessionName",
                    "concessionThresholdType",
                    "tedAwardNoticeRequired",
                    "concessionType",
                    "constructionActivities.newBuild",
                    "constructionActivities.reconstruction",
                    "constructionActivities.maintenance",
                    "constructionActivities.services101",
                    "constructionActivities.socialAnnex3",
                    "constructionActivities.business",
                    "servicesActivities.construction723",
                    "servicesActivities.socialAnnex3",
                    "servicesActivities.business",
                    "concessionSubjectDescription",
                    "mainCpvCode",
                    "economicActivities",
                    "concessionObjectDescription",
                    "concessionTerritoryDescription",
                    "concessionaireName",
                    "concessionaireEik",
                    "concessionaireNationality",
                    "contractSigningDate",
                    "contractEffectiveDate",
                    "concessionTermMonths",
                    "concessionIsMigrated",
                    "concessionEndDate",
                    "concessionValue",
                ].sort(),
            );
            for (const nodeId of scalarBoundNodeIds) {
                expect(readOnlyNodeIds).toContain(nodeId);
            }
            for (const nodeId of [
                "exceptionSection1Item1",
                "sectorActivities",
                "reservedConcession",
                "concessionaireIsSme",
                "extensionType",
                "usesSubcontractors",
                "usesThirdPartyResources",
            ]) {
                expect(readOnlyNodeIds).not.toContain(nodeId);
            }
        });

        it("offers the legacy subjects only for a migrated concession", () => {
            // Act
            const options = schema.nodes.concessionType.options;

            // Assert
            expect(options?.map((option) => option.value)).toEqual([
                "construction",
                "services",
                ...legacySubjects,
            ]);
            expect(
                options
                    ?.filter((option) => legacySubjects.includes(option.value))
                    .map((option) => option.visibleWhen),
            ).toEqual(legacySubjects.map(() => migratedConcessionPredicate));
        });

        it("fills the additional CPV codes and the locations from the register as locked groups", () => {
            // Assert
            expect(sectionById("additionalCpvCodes").readOnly).toBe(true);
            expect(sectionById("locations").readOnly).toBe(true);
            expect(
                bindings.filter((binding) => "sectionId" in binding),
            ).toEqual([
                expect.objectContaining({
                    sectionId: "additionalCpvCodes",
                    sourceId: "concession.additionalCpvCodes",
                }),
                expect.objectContaining({
                    sectionId: "locations",
                    sourceId: "concession.placeSettlementNames",
                }),
                expect.objectContaining({
                    sectionId: "locations",
                    sourceId: "concession.placeMunicipalityNames",
                }),
                expect.objectContaining({
                    sectionId: "locations",
                    sourceId: "concession.placeNutsCodes",
                }),
            ]);
        });

        it("offers add and remove without a ceiling on the two authored groups", () => {
            // Assert
            for (const sectionId of [
                "subcontractedActivities",
                "thirdParties",
            ]) {
                expect(sectionById(sectionId).repeatable).toBe(true);
                expect(sectionById(sectionId).readOnly).toBeUndefined();
                expect(sectionById(sectionId).maxInstances).toBeUndefined();
            }
        });
    });
});

describe("bgProvider for the Приложение № 4 Формуляр", () => {
    describe("success", () => {
        it("advertises the form, which is what opens the create affordance", async () => {
            // Act
            const forms = await bgProvider.listForms();

            // Assert
            expect(forms).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        formKey: BgPublicationFormKey.ZkAnnex4OpenConcessionLot,
                        providerVersion: "v1",
                    }),
                ]),
            );
        });

        it("seeds no answers, even from a filled concedent profile", () => {
            // Act
            const initialAnswers = bgProvider.buildInitialAnswers?.(
                BgPublicationFormKey.ZkAnnex4OpenConcessionLot,
                { concedentOrganization: { name: "Община Тест" } },
            );

            // Assert
            expect(initialAnswers?.values ?? {}).toEqual({});
        });

        it("never waits for a Държавен вестник confirmation, as an original or a corrigendum", () => {
            // Act
            const awaitsAsOriginal = bgProvider.awaitsPublicationConfirmation?.(
                BgPublicationFormKey.ZkAnnex4OpenConcessionLot,
                { concessionLaw: "ZK" },
            );
            const awaitsAsCorrigendum =
                bgProvider.awaitsPublicationConfirmation?.(
                    BgPublicationFormKey.ZkAnnex4OpenConcessionLot,
                    { concessionLaw: "ZK", isCorrigendum: true },
                );

            // Assert
            expect(awaitsAsOriginal).toBe(false);
            expect(awaitsAsCorrigendum).toBe(false);
        });
    });
});
