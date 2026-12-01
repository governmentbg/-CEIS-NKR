import { describe, expect, it } from "vitest";

import { bgProvider } from "../../application/providers/bg/bg-provider";
import { zuchkAwardNoticeV1 } from "../../application/providers/bg/definitions/generated/zuchk-award-notice.v1.generated";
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

const { schema, bindings, readOnlyNodeIds, pageLayout } = zuchkAwardNoticeV1;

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

// Every binding on this form names a source; the union also admits a constant
// binding, which the Bulgarian award notices do not use.
function bindingSourceIds(): readonly string[] {
    return bindings.map((binding) =>
        "sourceId" in binding ? binding.sourceId : "",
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

describe("zuchkAwardNoticeV1", () => {
    describe("success", () => {
        it("is registered under the law-named form key the routing switches on", () => {
            // Assert
            expect(zuchkAwardNoticeV1.formKey).toBe(
                BgPublicationFormKey.ZuchkConcessionAwardNotice,
            );
            expect(zuchkAwardNoticeV1.version).toBe("v1");
            expect(zuchkAwardNoticeV1.title).toBe(
                "Обявление за възложена концесия за морски плаж по ЗУЧК",
            );
        });

        it("mints its keywords under the form key's own prefix", () => {
            // Act
            const nodeKeyword = bgNodeLabelKeyword(
                zuchkAwardNoticeV1.formKey,
                "seaBeachName",
            );
            const sectionKeyword = bgSectionLabelKeyword(
                zuchkAwardNoticeV1.formKey,
                "2.2.2",
            );
            const ruleKeyword = bgRuleMessageKeyword(
                zuchkAwardNoticeV1.formKey,
                "seaBeachLocationsRequired",
            );

            // Assert
            expect(nodeKeyword).toBe(
                "str_bg_form_zuchk_concession_award_notice_field_seaBeachName",
            );
            expect(sectionKeyword).toBe(
                "str_bg_form_zuchk_concession_award_notice_section_2_2_2",
            );
            expect(ruleKeyword).toBe(
                "str_bg_form_zuchk_concession_award_notice_rule_seaBeachLocationsRequired",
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

        it("anchors every rule to a real node", () => {
            // Assert
            expect(schema.rules).toHaveLength(8);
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

        // The whole reason the resolver's procedure branch is lazy: a ЗУЧК
        // concession has no procedure row, so a stray `procedure.*` binding
        // would make a special-law notice depend on a procedure that cannot
        // exist.
        it("declares no procedure binding source, there being no ЗУЧК procedure to read", () => {
            // Act
            const sourceIds = bindingSourceIds();

            // Assert
            expect(sourceIds.length).toBeGreaterThan(0);
            for (const sourceId of sourceIds) {
                expect(sourceId.startsWith("procedure.")).toBe(false);
            }
        });

        it("gives each of the notice's four points its own page, with §4 tabbed by its four groupings", () => {
            // Act
            const pageSectionIds = pageLayout.pages.map(
                (page) => page.sectionId,
            );

            // Assert
            expect(pageSectionIds).toEqual(["1", "2", "3", "4"]);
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

        it("numbers every page the left menu offers, so no entry reads without its point", () => {
            // Act
            const pointNumbers = schema.sections.map(
                (section) => section.pointNumber,
            );

            // Assert
            expect(pointNumbers).toEqual(["1", "2", "3", "4"]);
        });

        it("gathers §4's eight points into four unnumbered groupings, each holding a run of consecutive points", () => {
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
                            : schema.nodes[child.nodeId]?.pointNumber,
                    ),
                ]),
            ).toEqual([
                ["4-a", undefined, ["4.1"]],
                ["4-b", undefined, ["4.2"]],
                ["4-c", undefined, ["4.3", "4.4", "4.5"]],
                ["4-d", undefined, ["4.6", "4.7", "4.8"]],
            ]);
        });

        it("carries the specification's point number on every section whose id is not already one", () => {
            // Assert
            expect(sectionById("seaBeachLocations").pointNumber).toBe(
                "2.2.2.2",
            );
            expect(sectionById("awardCriteria").pointNumber).toBe("3.4");
            expect(
                sectionById("concessionaireInfo.consortiumMembers").pointNumber,
            ).toBe("4.1.2.3");
            expect(
                sectionById("concessionaireInfo.representatives").pointNumber,
            ).toBe("4.1.3");
            expect(
                sectionById("subcontractorInfo.subcontractedActivities")
                    .pointNumber,
            ).toBe("4.1.4.3");
            expect(
                sectionById("subcontractorInfo.namedSubcontractors")
                    .pointNumber,
            ).toBe("4.1.4.4.3");
            expect(
                sectionById("concessionContractInfo.entryIntoForceConditions")
                    .pointNumber,
            ).toBe("4.2.3.3");
        });

        // The grantor address block is an addition taken from the ЗК form, and
        // the specification numbers no such point.
        it("leaves the added grantor address section unnumbered", () => {
            // Assert
            expect(sectionById("grantor.address").pointNumber).toBeUndefined();
        });

        it("numbers a field the specification counts as a point of its own, so the numbering reads without gaps", () => {
            // Arrange
            const singleFieldPoints = [
                ["1.2.1", "contractSigningAuthority"],
                ["2.1", "concessionName"],
                ["2.2.1.1", "concessionSubject.mandatoryActivities"],
                ["2.2.2.1", "seaBeachName"],
                ["2.2.2.7", "hasConcessionObjectAccessories"],
                ["2.2.2.7.3", "concessionObjectAccessoriesDescription"],
                ["2.2.2.8", "isAccessibleBeachForDisabledPeople"],
                ["3.1", "procedureType"],
                ["3.3", "submittedOffersCount"],
                ["3.5", "awardedParticipantRank"],
                ["4.1.1", "concessionaireInfo.name"],
                ["4.1.1.1", "concessionaireInfo.registrationData"],
                ["4.1.2", "concessionaireInfo.participationForm"],
                ["4.1.4.1", "subcontractorInfo.subcontractingProhibited"],
                ["4.1.5", "concessionaireInfo.isSme"],
                ["4.2.4", "concessionContractInfo.entryIntoForceDate"],
                ["4.4.2.3", "concessionDuration.extensionMonths"],
                ["4.6", "totalContractedInvestmentsEurInclVat"],
                ["4.8", "otherConcessionInformation"],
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

        // Normalized numbering, answering the specification's own open question
        // 9.4: the source page numbers the prices 4.8.1 and 4.8.2 and then
        // numbers «Друга информация» 4.8 as well, which would print two
        // different 4.8s on one notice.
        it("normalizes the beach-accessory prices to 4.7, leaving 4.8 to the other-information field", () => {
            // Assert
            expect(sectionById("4.7").pointNumber).toBe("4.7");
            expect(
                schema.nodes["beachAccessoryPrices.umbrellaPriceEurInclVat"]
                    .pointNumber,
            ).toBe("4.7.1");
            expect(
                schema.nodes["beachAccessoryPrices.sunbedPriceEurInclVat"]
                    .pointNumber,
            ).toBe("4.7.2");
            expect(schema.nodes.otherConcessionInformation.pointNumber).toBe(
                "4.8",
            );
        });

        it("binds only the name, the law-derived subject, the coordinates, the migrated flag, the grantor and its name, and locks each one", () => {
            // Arrange
            const expectedBoundNodeIds = [
                "concessionIsMigrated",
                "concessionName",
                "concessionObject.latitude",
                "concessionObject.longitude",
                "concessionSubject.name",
                "grantor.name",
                "grantor.type",
                "procedureType",
            ];

            // Act
            const boundNodeIds = Object.entries(schema.nodes)
                .filter(([, node]) => node.readOnly)
                .map(([nodeId]) => nodeId);

            // Assert
            expect(boundNodeIds.sort()).toEqual(expectedBoundNodeIds);
            expect([...readOnlyNodeIds].sort()).toEqual(expectedBoundNodeIds);
            expect([...bindingSourceIds()].sort()).toEqual([
                "concedent.grantorTypeCode",
                "concession.concedentName",
                "concession.concessionName",
                "concession.concessionSubjectTypeName",
                "concession.geoLat",
                "concession.geoLng",
                "concession.isMigratedCode",
                "concession.zuchkProcedureTypeName",
            ]);
        });

        // ADR 0037: the register no longer keeps these for a ЗУЧК concession,
        // so the officer types them on the notice.
        it("leaves every field the special-law register no longer holds to the author", () => {
            // Arrange
            const authorEnteredNodeIds = [
                "concessionSubject.assignedServices",
                "concessionSubject.shortDescription",
                "concessionObject.shortDescription",
                "concessionObject.territory",
                "awardDecision.number",
                "awardDecision.date",
                "awardedParticipantRank",
                "awardedParticipantRankOtherExplanation",
                "concessionaireInfo.name",
                "concessionaireInfo.registrationData",
                "concessionaireInfo.nationality",
                "concessionaireInfo.participationForm",
                "concessionaireInfo.consortiumRepresentative",
                "concessionaireInfo.consortiumMembers.name",
                "concessionaireInfo.consortiumMembers.registrationData",
                "concessionContractInfo.signingDate",
                "concessionContractInfo.entryIntoForceDate",
                "concessionValueInfo.estimatedValueEurExclVat",
                "concessionValueInfo.awardedValueEurExclVat",
                "concessionDuration.baseDurationMonths",
                "concessionRemuneration.minimumAnnualAmountEurExclVat",
                "seaBeachLocations.district",
                "seaBeachLocations.municipality",
                "seaBeachLocations.settlement",
                "seaBeachLocations.nutsCode",
            ];

            // Act
            const boundNodeIds = new Set(
                bindings.map((binding) =>
                    "nodeId" in binding
                        ? binding.nodeId
                        : parseAnswerKey(binding.nodeKey).nodeId,
                ),
            );

            // Assert
            for (const nodeId of authorEnteredNodeIds) {
                expect(schema.nodes[nodeId].readOnly).toBe(false);
                expect(readOnlyNodeIds).not.toContain(nodeId);
                expect(boundNodeIds.has(nodeId)).toBe(false);
            }
        });

        // Both statutory constants are bound rather than preset: a preset feeds
        // only the visibility pass, never a stored answer, so a visible field
        // left on one renders empty and stays typeable.
        it("locks the two fixed statutory texts through a binding rather than a preset", () => {
            // Assert
            expect(schema.nodes["concessionSubject.name"].readOnly).toBe(true);
            expect(
                schema.nodes["concessionSubject.name"].presetValue,
            ).toBeUndefined();
            expect(schema.nodes.procedureType.readOnly).toBe(true);
            expect(schema.nodes.procedureType.presetValue).toBeUndefined();
            expect(bindingSourceIds()).toEqual(
                expect.arrayContaining([
                    "concession.concessionSubjectTypeName",
                    "concession.zuchkProcedureTypeName",
                ]),
            );
        });

        // There is no procedure row and no register column behind these, so the
        // officer still types them: the opening decision and the procedure's own
        // results, the beach's own measurements, the contract's terms, and the
        // ЗУЧК-only money — роялти, the investments total, which the register
        // holds excluding VAT where the notice asks for it including, and the
        // accessory tariff.
        it("leaves every field the model cannot serve to the author", () => {
            // Assert
            for (const nodeId of [
                "contractSigningAuthority",
                "concessionSubject.mandatoryActivities",
                "seaBeachName",
                "seaBeachTotalAreaSqm",
                "seaBeachActiveAreaSqm",
                "openingDecision.number",
                "submittedOffersCount",
                "concessionaireInfo.isSme",
                "subcontractorInfo.subcontractingProhibited",
                "concessionContractInfo.signingPartyType",
                "concessionRemuneration.royaltyPercent",
                "totalContractedInvestmentsEurInclVat",
                "beachAccessoryPrices.umbrellaPriceEurInclVat",
                "otherConcessionInformation",
            ]) {
                expect(schema.nodes[nodeId].readOnly).toBe(false);
                expect(readOnlyNodeIds).not.toContain(nodeId);
            }
        });

        it("asks each of the two decisions for its number, its date and the Държавен вестник issue that promulgated it", () => {
            // Arrange
            const decisionSections = [
                ["3.2.1", "openingDecision"],
                ["3.2.2", "awardDecision"],
            ] as const;

            // Assert
            for (const [sectionId, decision] of decisionSections) {
                expect(
                    sectionById(sectionId).children.map((child) =>
                        child.kind === "node" ? child.nodeId : "",
                    ),
                ).toEqual([
                    `${decision}.number`,
                    `${decision}.date`,
                    `${decision}.stateGazetteIssueNumber`,
                    `${decision}.stateGazetteIssueDate`,
                ]);
                expect(
                    schema.nodes[`${decision}.stateGazetteIssueNumber`],
                ).toMatchObject({
                    fieldType: "text",
                    readOnly: false,
                    constraints: { required: true, maxLength: 20 },
                });
                expect(
                    schema.nodes[`${decision}.stateGazetteIssueDate`],
                ).toMatchObject({
                    fieldType: "date",
                    readOnly: false,
                    constraints: { required: true },
                });
            }
        });

        it("words the negative accessories and entry-into-force options as the notice template does", () => {
            // Arrange
            const noAccessoriesLabel =
                "Не – обектът на концесията не включва принадлежности";
            const noConditionsLabel = "Не са предвидени";

            // Act
            const accessoriesOptionLabels =
                schema.nodes.hasConcessionObjectAccessories.options?.map(
                    (option) => option.label.bg,
                );
            const conditionsOptionLabels = schema.nodes[
                "concessionContractInfo.hasEntryIntoForceConditions"
            ].options?.map((option) => option.label.bg);

            // Assert
            expect(accessoriesOptionLabels).toEqual(["Да", noAccessoriesLabel]);
            expect(conditionsOptionLabels).toEqual(["Да", noConditionsLabel]);
        });

        it("binds no repeatable group", () => {
            // Act
            const repeatableBindings = bindings.filter(
                (binding) => "sectionId" in binding,
            );

            // Assert
            expect(repeatableBindings).toEqual([]);
        });

        it("offers add and remove on every group, the locations and consortium members included", () => {
            // Assert
            for (const sectionId of [
                "seaBeachLocations",
                "awardCriteria",
                "concessionaireInfo.consortiumMembers",
                "concessionaireInfo.representatives",
                "subcontractorInfo.subcontractedActivities",
                "subcontractorInfo.namedSubcontractors",
                "concessionContractInfo.entryIntoForceConditions",
            ]) {
                expect(sectionById(sectionId).repeatable).toBe(true);
                expect(sectionById(sectionId).readOnly).toBeUndefined();
                expect(sectionById(sectionId).maxInstances).toBeUndefined();
            }
        });

        it("lets the author fill the beach's location across a district cascade", () => {
            // Act
            const locationNodeIds = sectionById(
                "seaBeachLocations",
            ).children.map((child) =>
                child.kind === "node" ? child.nodeId : "",
            );

            // Assert
            expect(locationNodeIds).toEqual([
                "seaBeachLocations.district",
                "seaBeachLocations.municipality",
                "seaBeachLocations.settlement",
                "seaBeachLocations.nutsCode",
            ]);
            expect(
                schema.nodes["seaBeachLocations.municipality"].nomenclature,
            ).toEqual({
                source: "municipality",
                cascadeFromNodeId: "seaBeachLocations.district",
            });
            expect(
                schema.nodes["seaBeachLocations.settlement"].nomenclature,
            ).toEqual({
                source: "settlement",
                cascadeFromNodeId: "seaBeachLocations.municipality",
            });
            for (const nodeId of locationNodeIds) {
                expect(readOnlyNodeIds).not.toContain(nodeId);
            }
        });

        // A ЗУЧК concession is never joint — Concession.create hard-codes
        // jointConcedentOrganizationIds to none — so the ЗК form's bound
        // joint-authority group could only ever render zero rows.
        it("omits the joint-authority group while keeping the joint grantor option a bound field can never select", () => {
            // Assert
            expect(
                Object.keys(schema.nodes).filter((nodeId) =>
                    nodeId.startsWith("grantor.jointAuthorities"),
                ),
            ).toEqual([]);
            expect(
                schema.nodes["grantor.type"].options?.map(
                    (option) => option.value,
                ),
            ).toEqual(["minister", "mayor", "jointConcessionAuthority"]);
            expect(schema.nodes["grantor.type"].readOnly).toBe(true);
        });

        // Every gate below §4.1.4 states its full ancestry rather than chaining
        // single-operand predicates: save-draft prunes no hidden answer, so a
        // flipped top-level answer would otherwise leave the groups below
        // visible off a stale one.
        it("gates each level of the subcontractor tree on its full ancestry", () => {
            // Assert
            expect(
                predicateFieldIds(
                    schema.nodes["subcontractorInfo.usesSubcontractors"]
                        .constraints?.visibleWhen,
                ),
            ).toEqual(["subcontractorInfo.subcontractingProhibited"]);
            expect(
                predicateFieldIds(
                    sectionById("subcontractorInfo.subcontractedActivities")
                        .visibleWhen,
                ).sort(),
            ).toEqual([
                "subcontractorInfo.subcontractingProhibited",
                "subcontractorInfo.usesSubcontractors",
            ]);
            expect(
                predicateFieldIds(
                    schema.nodes["subcontractorInfo.hasNamedSubcontractors"]
                        .constraints?.visibleWhen,
                ).sort(),
            ).toEqual([
                "subcontractorInfo.subcontractingProhibited",
                "subcontractorInfo.usesSubcontractors",
            ]);
            expect(
                predicateFieldIds(
                    sectionById("subcontractorInfo.namedSubcontractors")
                        .visibleWhen,
                ).sort(),
            ).toEqual([
                "subcontractorInfo.hasNamedSubcontractors",
                "subcontractorInfo.subcontractingProhibited",
                "subcontractorInfo.usesSubcontractors",
            ]);
        });

        // The specification marks 4.2.4 mandatory and the register already
        // requires contractStartsOn at publication, so the ЗК form's «договорът
        // не е влязъл в сила» escape hatch would be unreachable here.
        it("requires the entry-into-force date outright, with no not-in-force escape hatch", () => {
            // Assert
            expect(
                schema.nodes["concessionContractInfo.entryIntoForceDate"]
                    .constraints?.required,
            ).toBe(true);
            expect(schema.nodes).not.toHaveProperty(
                "concessionContractInfo.notEnteredIntoForce",
            );
        });

        it("names each three-column subcontractor row, the specification asking for its activities too", () => {
            // Act
            const columns = sectionById(
                "subcontractorInfo.namedSubcontractors",
            ).children.map((child) =>
                child.kind === "node" ? child.nodeId : "",
            );

            // Assert
            expect(columns).toEqual([
                "subcontractorInfo.namedSubcontractors.name",
                "subcontractorInfo.namedSubcontractors.registrationData",
                "subcontractorInfo.namedSubcontractors.activities",
            ]);
        });

        // Notice answers with no column behind them, so borrowing
        // Decimal(15, 2)'s ceiling would assert a storage limit that does not
        // apply.
        it("bounds every money field below by zero and above by nothing", () => {
            // Assert
            for (const nodeId of [
                "concessionValueInfo.estimatedValueEurExclVat",
                "concessionRemuneration.minimumAnnualAmountEurExclVat",
                "totalContractedInvestmentsEurInclVat",
                "beachAccessoryPrices.umbrellaPriceEurInclVat",
                "beachAccessoryPrices.sunbedPriceEurInclVat",
            ]) {
                expect(schema.nodes[nodeId].constraints?.min).toBe(0);
                expect(schema.nodes[nodeId].constraints?.max).toBeUndefined();
                expect(schema.nodes[nodeId].fieldType).toBe("number");
            }
        });

        // Mirrors the register's own bounds, so a value the register accepts can
        // never fail the notice.
        it("mirrors the register's bounds on each added mandatory description and coordinate", () => {
            // Assert
            expect(
                schema.nodes["concessionSubject.shortDescription"].constraints,
            ).toMatchObject({ required: true, minLength: 50, maxLength: 8000 });
            expect(
                schema.nodes["concessionObject.shortDescription"].constraints,
            ).toMatchObject({ required: true, minLength: 30, maxLength: 8000 });
            expect(
                schema.nodes["concessionObject.territory"].constraints,
            ).toMatchObject({ required: true, minLength: 20, maxLength: 8000 });
            expect(
                schema.nodes["concessionObject.latitude"].constraints,
            ).toMatchObject({ required: true, min: -90, max: 90 });
            expect(
                schema.nodes["concessionObject.longitude"].constraints,
            ).toMatchObject({ required: true, min: -180, max: 180 });
        });

        // 420 is MAX_CONTRACT_DURATION_MONTHS, the ceiling the register already
        // enforces on contractDurationMonths, applied to the author-entered
        // extension as well so it is bounded by the same 35 years.
        it("caps the base duration and the extension by the register's own 420 months", () => {
            // Assert
            expect(
                schema.nodes["concessionDuration.baseDurationMonths"]
                    .constraints,
            ).toMatchObject({ min: 1, max: 420 });
            expect(
                schema.nodes["concessionDuration.extensionMonths"].constraints,
            ).toMatchObject({ min: 1, max: 420 });
        });

        // An award notice announcing a signed contract cannot truthfully report
        // zero offers.
        it("refuses an offer count below one", () => {
            // Assert
            expect(schema.nodes.submittedOffersCount.constraints?.min).toBe(1);
        });
    });
});

describe("bgProvider.listForms", () => {
    describe("success", () => {
        it("advertises the ЗУЧК award notice, which is what opens the create affordance", async () => {
            // Act
            const forms = await bgProvider.listForms();

            // Assert
            expect(forms).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        formKey:
                            BgPublicationFormKey.ZuchkConcessionAwardNotice,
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
                formKey: zuchkAwardNoticeV1.formKey,
                providerVersion: zuchkAwardNoticeV1.version,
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
