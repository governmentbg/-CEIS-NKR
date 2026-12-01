import { describe, expect, it } from "vitest";

import { bgProvider } from "../../application/providers/bg/bg-provider";
import { zkAwardNoticeV1 } from "../../application/providers/bg/definitions/generated/zk-award-notice.v1.generated";
import {
    bgNodeLabelKeyword,
    bgSectionLabelKeyword,
} from "../../application/providers/bg/plan-bg-definition";
import { answerKey } from "../../domain";
import { BgPublicationFormKey } from "../../domain/bg-form-keys";
import type {
    PublicationFormSchema,
    PublicationFormSection,
} from "../../domain/publication-form-schema";
import {
    collectPredicateFieldIds,
    type VisibilityPredicate,
} from "../../domain/publication-form-visibility";

const { schema, bindings, readOnlyNodeIds, pageLayout } = zkAwardNoticeV1;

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

function predicateFieldIds(
    predicate: VisibilityPredicate | undefined,
): readonly string[] {
    const fieldIds = new Set<string>();

    if (predicate) {
        collectPredicateFieldIds(predicate, fieldIds);
    }

    return [...fieldIds];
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

describe("zkAwardNoticeV1", () => {
    describe("success", () => {
        it("is registered under the law-named form key the routing switches on", () => {
            // Assert
            expect(zkAwardNoticeV1.formKey).toBe(
                BgPublicationFormKey.ZkConcessionAwardNotice,
            );
            expect(zkAwardNoticeV1.version).toBe("v1");
            expect(zkAwardNoticeV1.title).toBe(
                "Обявление за възложена концесия по ЗК под европейския праг",
            );
        });

        it("mints its keywords under the form key's own prefix", () => {
            // Act
            const nodeKeyword = bgNodeLabelKeyword(
                zkAwardNoticeV1.formKey,
                "grantor.name",
            );
            const sectionKeyword = bgSectionLabelKeyword(
                zkAwardNoticeV1.formKey,
                "4.11",
            );

            // Assert
            expect(nodeKeyword).toBe(
                "str_bg_form_zk_concession_award_notice_field_grantor_name",
            );
            expect(sectionKeyword).toBe(
                "str_bg_form_zk_concession_award_notice_section_4_11",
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

        it("addresses only real nodes from every predicate", () => {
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

        it("gives every keyword a single owner", () => {
            // Act
            const keywords = [
                ...Object.values(schema.nodes).map((node) => node.label),
                ...allSections().map((section) => section.label),
            ];

            // Assert
            expect(new Set(keywords).size).toBe(keywords.length);
        });

        it("gives every one of the notice's five points its own page, with §4 tabbed by its four groupings", () => {
            // Act
            const pageSectionIds = pageLayout.pages.map(
                (page) => page.sectionId,
            );

            // Assert
            expect(pageSectionIds).toEqual(["1", "2", "3", "4", "5"]);
            expect(
                pageLayout.pages.find((page) => page.sectionId === "4")
                    ?.tabSectionIds,
            ).toEqual(["4-a", "4-b", "4-c", "4-d"]);
            for (const page of pageLayout.pages.filter(
                (candidate) => candidate.sectionId !== "4",
            )) {
                expect(page.tabSectionIds).toEqual([]);
            }
        });

        it("gathers §4's thirteen points into four unnumbered groupings, each holding a run of consecutive points", () => {
            // Act
            const groupings = sectionById("4").children.map((child) =>
                child.kind === "section" ? child.section : null,
            );

            // Assert
            expect(
                groupings.map((grouping) => [
                    grouping?.id,
                    grouping?.pointNumber,
                    grouping?.children.map((child) =>
                        child.kind === "section"
                            ? child.section.pointNumber
                            : "field",
                    ),
                ]),
            ).toEqual([
                ["4-a", undefined, ["4.1", "4.2", "4.3", "4.4"]],
                ["4-b", undefined, ["4.5", "4.6", "4.7"]],
                ["4-c", undefined, ["4.8", "4.9", "4.10"]],
                ["4-d", undefined, ["4.11", "4.12", "4.13"]],
            ]);
        });

        it("carries the specification's point number on every section it numbers", () => {
            // Assert
            expect(sectionById("grantor.jointAuthorities").pointNumber).toBe(
                "1.1.3",
            );
            expect(sectionById("awardCriteria").pointNumber).toBe("3.4");
            expect(
                sectionById("concessionaireInfo.groupMembers").pointNumber,
            ).toBe("4.1.1");
            expect(
                sectionById("concessionaireRepresentatives").pointNumber,
            ).toBe("4.3");
            expect(sectionById("constructionInfo").pointNumber).toBe("4.8");
            expect(sectionById("mainServices").pointNumber).toBe("4.9");
            expect(
                sectionById("concessionRemuneration.details").pointNumber,
            ).toBe("4.11.2");
        });

        it("numbers a field the specification counts as a point of its own, so the numbering reads without gaps", () => {
            // Arrange
            const singleFieldPoints = [
                ["1.1.1", "grantor.name"],
                ["1.1.2", "grantor.type"],
                ["2.1", "concessionName"],
                ["3.1", "procedureType"],
                ["3.3", "procedureOfficialId"],
                ["4.4.1", "subcontractorInfo.usesSubcontractors"],
                ["4.4.2", "subcontractorInfo.hasNamedSubcontractors"],
                ["4.11.1", "concessionRemuneration.isDue"],
            ] as const;

            // Assert
            for (const [pointNumber, nodeId] of singleFieldPoints) {
                expect(schema.nodes[nodeId]?.pointNumber).toBe(pointNumber);
            }
        });

        it("claims each point number once across its sections and its fields", () => {
            // Act
            const claimed = [
                ...allSections()
                    .map((section) => section.pointNumber)
                    .filter((pointNumber) => pointNumber !== undefined),
                ...Object.values(schema.nodes)
                    .map((node) => node.pointNumber)
                    .filter((pointNumber) => pointNumber !== undefined),
            ];

            // Assert
            expect(new Set(claimed).size).toBe(claimed.length);
        });

        it("keeps §3 in point order, so its numbered fields read between its numbered sections", () => {
            // Act
            const childPointNumbers = sectionById("3").children.map((child) =>
                child.kind === "section"
                    ? child.section.pointNumber
                    : schema.nodes[child.nodeId]?.pointNumber,
            );

            // Assert
            expect(childPointNumbers).toEqual(["3.1", "3.2", "3.3", "3.4"]);
        });

        it("numbers every page the left menu offers, so no entry reads without its point", () => {
            // Act
            const pointNumbers = schema.sections.map(
                (section) => section.pointNumber,
            );

            // Assert
            expect(pointNumbers).toEqual(["1", "2", "3", "4", "5"]);
        });

        it("binds every field the register answers and locks each one", () => {
            // Act
            const boundNodeIds = Object.entries(schema.nodes)
                .filter(([, node]) => node.readOnly)
                .map(([nodeId]) => nodeId);

            // Assert
            expect(boundNodeIds).toEqual(
                expect.arrayContaining([
                    "grantor.type",
                    "concessionName",
                    "concessionSubject.type",
                    "concessionSubject.shortDescription",
                    "concessionObject.location.settlement",
                    "concessionObject.location.municipality",
                    "procedureType",
                    "awardDecisionData.number",
                    "awardDecisionData.date",
                    "procedureOfficialId",
                    "concessionaireInfo.name",
                    "concessionaireInfo.isGroup",
                    "concessionValueInfo.estimatedValue",
                    "concessionValueInfo.awardedValue",
                    "concessionDuration.months",
                    "concessionContractInfo.signingDate",
                    "concessionContractInfo.entryIntoForceDate",
                    "constructionInfo.descriptionAndScope",
                    "economicActivities",
                    "concessionRemuneration.annualMinimumPayment.amountEurExclVat",
                    "euFundedProject",
                    "euFundedProject.projectInfo",
                ]),
            );
            for (const nodeId of boundNodeIds) {
                expect(readOnlyNodeIds).toContain(nodeId);
            }
        });

        it("reads the concessionaire's correspondence address from the author, there being no RegiX", () => {
            // Act
            const addressNodeIds = Object.keys(schema.nodes).filter((nodeId) =>
                nodeId.startsWith("concessionaireCorrespondenceAddress."),
            );

            // Assert
            expect(addressNodeIds).toHaveLength(8);
            for (const nodeId of addressNodeIds) {
                expect(readOnlyNodeIds).not.toContain(nodeId);
            }
        });

        it("leaves the four fields the basic data cannot answer to the author", () => {
            // Assert
            for (const nodeId of [
                "subcontractorInfo.usesSubcontractors",
                "concessionContractInfo.entryIntoForceConditions",
                "concessionRemuneration.isDue",
                "grantorPaymentsToConcessionaire",
            ]) {
                expect(schema.nodes[nodeId].readOnly).toBe(false);
                expect(readOnlyNodeIds).not.toContain(nodeId);
            }
        });

        it("binds the grantor's name to the concession's concedent name", () => {
            // Act
            const binding = bindings.find(
                (candidate) =>
                    "nodeKey" in candidate &&
                    candidate.nodeKey === answerKey("grantor.name"),
            );

            // Assert
            expect(binding).toMatchObject({
                sourceId: "concession.concedentName",
            });
            expect(schema.nodes["grantor.name"]?.readOnly).toBe(true);
        });

        it("fills each bound repeatable group one row per source entry", () => {
            // Act
            const repeatableBindings = bindings.filter(
                (binding) => "sectionId" in binding,
            );

            // Assert
            expect(repeatableBindings).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        sectionId: "grantor.jointAuthorities",
                        sourceId: "concession.jointAuthorityNames",
                    }),
                    expect.objectContaining({
                        sectionId: "awardCriteria",
                        sourceId: "procedure.awardCriteriaNames",
                    }),
                    expect.objectContaining({
                        sectionId: "concessionaireInfo.groupMembers",
                        sourceId: "concession.concessionaireGroupMemberNames",
                    }),
                    expect.objectContaining({
                        sectionId: "mainServices",
                        sourceId: "concession.serviceNames",
                    }),
                    expect.objectContaining({
                        sectionId: "mainServices",
                        sourceId: "concession.servicePrices",
                    }),
                ]),
            );
        });

        it("hides add and remove on a bound group and offers them on an authored one", () => {
            // Assert
            expect(sectionById("grantor.jointAuthorities").readOnly).toBe(true);
            expect(sectionById("awardCriteria").readOnly).toBe(true);
            expect(
                sectionById("concessionaireInfo.groupMembers").readOnly,
            ).toBe(true);
            expect(sectionById("mainServices").readOnly).toBe(true);
            expect(
                sectionById("concessionaireRepresentatives").readOnly,
            ).toBeUndefined();
            expect(
                sectionById("subcontractorInfo.namedSubcontractors").readOnly,
            ).toBeUndefined();
        });

        it("caps none of the authored repeatable groups, as the specification allows", () => {
            // Assert
            for (const sectionId of [
                "concessionaireRepresentatives",
                "subcontractorInfo.namedSubcontractors",
            ]) {
                expect(sectionById(sectionId).repeatable).toBe(true);
                expect(sectionById(sectionId).maxInstances).toBeUndefined();
            }
        });

        it("gates the works section on the register's own subject classification", () => {
            // Act
            const gate = sectionById("constructionInfo").visibleWhen;

            // Assert
            expect(predicateFieldIds(gate)).toEqual(["concessionSubject.type"]);
            expect(schema.nodes["concessionSubject.type"].readOnly).toBe(true);
        });

        it("offers the legacy subjects only for a migrated concession", () => {
            // Act
            const options = schema.nodes["concessionSubject.type"].options;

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

        it("requires the remuneration format exactly when its amount is empty", () => {
            // Act
            const requiredWhen =
                schema.nodes["concessionRemuneration.oneTimePayment.format"]
                    .constraints?.requiredWhen;

            // Assert
            expect(requiredWhen).toEqual({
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

        it("asks for the not-in-force marker exactly when the bound entry date is empty", () => {
            // Act
            const constraints =
                schema.nodes["concessionContractInfo.notEnteredIntoForce"]
                    .constraints;
            const entryDate =
                schema.nodes["concessionContractInfo.entryIntoForceDate"];

            // Assert
            expect(constraints?.visibleWhen).toEqual(constraints?.requiredWhen);
            expect(predicateFieldIds(constraints?.visibleWhen)).toEqual([
                "concessionContractInfo.entryIntoForceDate",
            ]);
            expect(entryDate.constraints?.required).toBeUndefined();
            expect(entryDate.readOnly).toBe(true);
        });

        it("leaves the concessionaire's postal code free of a Bulgarian pattern", () => {
            // Act
            const postalCode =
                schema.nodes["concessionaireCorrespondenceAddress.postalCode"];

            // Assert
            expect(postalCode.constraints?.required).toBe(true);
            expect(postalCode.constraints?.pattern).toBeUndefined();
        });

        it("offers one construction sub-type node per value the register can hold", () => {
            // Act
            const constructionSubTypes = Object.keys(schema.nodes).filter(
                (nodeId) =>
                    nodeId.startsWith("concessionSubject.construction."),
            );
            const servicesSubTypes = Object.keys(schema.nodes).filter(
                (nodeId) => nodeId.startsWith("concessionSubject.services."),
            );

            // Assert
            expect(constructionSubTypes).toHaveLength(6);
            expect(servicesSubTypes).toHaveLength(3);
            expect(constructionSubTypes).toContain(
                "concessionSubject.construction.socialAnnex3",
            );
        });
    });
});

describe("bgProvider.listForms", () => {
    describe("success", () => {
        it("advertises the ЗК award notice beside the procedure's opening notice", async () => {
            // Act
            const forms = await bgProvider.listForms();

            // Assert
            expect(forms.map((form) => form.formKey)).toContain(
                BgPublicationFormKey.ZkConcessionAwardNotice,
            );
            expect(forms.map((form) => form.formKey)).toContain(
                BgPublicationFormKey.ProcedureOpeningNotice,
            );
        });
    });
});
