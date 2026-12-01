import { describe, expect, it } from "vitest";

import { bgProvider } from "../../application/providers/bg/bg-provider";
import { buildConcessionAmendmentNoticeReadOnlyNodeKeys } from "../../application/providers/bg/seeds/concession-amendment-notice.seed";
import {
    answerKey,
    evaluatePublicationFormRules,
    type PublicationFormValidationIssue,
} from "../../domain";
import { BgPublicationFormKey } from "../../domain/bg-form-keys";
import type { PublicationFormFieldBinding } from "../../domain/publication-form-binding";
import type {
    PublicationFormChild,
    PublicationFormSchema,
    PublicationFormSection,
} from "../../domain/publication-form-schema";
import { collectPredicateFieldIds } from "../../domain/publication-form-visibility";

const formKey = BgPublicationFormKey.ConcessionAmendmentNotice;

const legacySubjectKinds = [
    "legacyUseZk2018",
    "legacyConstructionZk2006",
    "legacyServicesZk2006",
    "legacySpecialUseStatePropertyZk1995",
    "legacySpecialUseMunicipalPropertyZos",
];

// The nine derived toggles, each paired with the §5.3 subsection it opens. The
// pairing is the whole §5.3 mechanism: the register decides whether a change is
// announced, and the operator cannot answer around it.
const derivedToggles = [
    ["changes.concessionValue", "amendmentChange.concessionValue", "5.3.1"],
    [
        "changes.concessionDuration",
        "amendmentChange.concessionDuration",
        "5.3.2",
    ],
    ["changes.works", "amendmentChange.works", "5.3.3"],
    ["changes.services", "amendmentChange.services", "5.3.4"],
    [
        "changes.economicActivities",
        "amendmentChange.economicActivities",
        "5.3.5",
    ],
    ["changes.investmentProgram", "amendmentChange.investmentProgram", "5.3.6"],
    [
        "changes.minimumRemuneration",
        "amendmentChange.minimumRemuneration",
        "5.3.7",
    ],
    [
        "changes.concessionPayments",
        "amendmentChange.concessionPayments",
        "5.3.8",
    ],
    ["changes.concessionaire", "amendmentChange.concessionaire", "5.3.9"],
] as const;

// Everything the operator answers. The complement of the bound set, and the
// reason this list is spelled out rather than derived: a field quietly moving
// from author-entered to bound would publish a fact the register does not hold,
// and the other way round would let a ЗУЧК author retype what the register
// already knows.
const authorEnteredNodeIds = [
    "grantor.address.settlement",
    "grantor.address.nutsCode",
    "grantor.address.postalCode",
    "grantor.address.streetAddress",
    "grantor.email",
    "grantor.website",
    "grantor.phone",
    "grantor.fax",
    "grantor.mainActivity",
    "amendmentGrounds.description",
    "isProvidedByReviewClause",
    "previousPublications.place",
    "previousPublications.number",
    "previousPublications.date",
    "previousPublicationsNotApplicable",
    "change.works.typeChanged",
    "change.works.volumeChanged",
    "change.investmentProgram.hasOtherChange",
    "change.investmentProgram.other",
    "change.concessionaire.newOtherRegistration",
    "change.concessionaire.address.settlement",
    "change.concessionaire.address.nutsCode",
    "change.concessionaire.address.postalCode",
    "change.concessionaire.address.streetAddress",
    "change.concessionaire.address.email",
    "change.concessionaire.address.website",
    "change.concessionaire.address.phone",
    "change.concessionaire.address.fax",
    "changes.other",
    "change.other.items.description",
    "reviewBody.name",
    "reviewBody.country",
    "reviewBody.postalCode",
    "reviewBody.settlement",
    "reviewBody.address",
    "reviewBody.website",
    "reviewBody.email",
    "reviewBody.phone",
    "reviewBody.fax",
    "reviewDeadlineInformation.office.settlement",
    "reviewDeadlineInformation.office.nutsCode",
    "reviewDeadlineInformation.office.postalCode",
    "reviewDeadlineInformation.office.streetAddress",
    "reviewDeadlineInformation.office.email",
    "reviewDeadlineInformation.office.phone",
    "reviewDeadlineInformation.office.fax",
    "reviewDeadlineInformation.claimDeadline",
    "otherInformation",
];

function sourceIdOf(
    bindings: readonly PublicationFormFieldBinding[],
    nodeId: string,
): string | undefined {
    for (const binding of bindings) {
        if ("nodeKey" in binding && binding.nodeKey === answerKey(nodeId)) {
            return "sourceId" in binding ? binding.sourceId : undefined;
        }

        if ("nodeId" in binding && binding.nodeId === nodeId) {
            return binding.sourceId;
        }
    }

    return undefined;
}

function findSection(
    children: readonly PublicationFormChild[],
    sectionId: string,
): PublicationFormSection | undefined {
    for (const child of children) {
        if (child.kind !== "section") {
            continue;
        }

        if (child.section.id === sectionId) {
            return child.section;
        }

        const nested = findSection(child.section.children, sectionId);
        if (nested) {
            return nested;
        }
    }

    return undefined;
}

// The field ids a child's own gate reads: a node's `visibleWhen`, or a
// section's. A child with no gate reads nothing.
function gateFieldIds(
    schema: PublicationFormSchema,
    child: PublicationFormChild,
): ReadonlySet<string> {
    const predicate =
        child.kind === "node"
            ? schema.nodes[child.nodeId]?.constraints?.visibleWhen
            : child.section.visibleWhen;
    const fieldIds = new Set<string>();

    if (predicate) {
        collectPredicateFieldIds(predicate, fieldIds);
    }

    return fieldIds;
}

async function loadDefinition(): Promise<{
    readonly schema: PublicationFormSchema;
    readonly bindings: readonly PublicationFormFieldBinding[];
}> {
    const form = (await bgProvider.listForms()).find(
        (entry) => entry.formKey === formKey,
    );

    if (!form) {
        throw new Error("Expected the amendment notice to be served.");
    }

    return {
        schema: await bgProvider.compileSchema(formKey, form.providerVersion),
        bindings: bgProvider.listBindings?.(formKey) ?? [],
    };
}

describe("the Bulgarian concession amendment notice definition", () => {
    describe("success", () => {
        it("is served at v1 under the key all three national cases route to", async () => {
            // Act
            const forms = await bgProvider.listForms();

            // Assert
            expect(forms).toContainEqual({
                formKey: "bg:concession-amendment-notice",
                kind: bgProvider.kind,
                providerVersion: "v1",
                title: "Обявление за изменение на възложена концесия",
            });
        });

        // EUC002 §5.3 opens every subsection with «Има изменение» and shows the
        // detail fields only on «Да». The toggle is the register's answer, so
        // every other child of the subsection has to read it: a detail left
        // ungated would print over a change the register says did not happen.
        it.each(derivedToggles)(
            "derives %s from %s and gates the rest of §%s on it",
            async (toggleNodeId, sourceId, sectionId) => {
                // Arrange
                const { schema, bindings } = await loadDefinition();

                // Act
                const toggle = schema.nodes[toggleNodeId];
                const section = findSection(
                    schema.sections.map((root) => ({
                        kind: "section" as const,
                        section: root,
                    })),
                    sectionId,
                );
                const [first, ...rest] = section?.children ?? [];
                const ungated = rest.filter(
                    (child) => !gateFieldIds(schema, child).has(toggleNodeId),
                );

                // Assert
                expect(toggle?.readOnly).toBe(true);
                expect(sourceIdOf(bindings, toggleNodeId)).toBe(sourceId);
                expect(first).toEqual({ kind: "node", nodeId: toggleNodeId });
                expect(rest.length).toBeGreaterThan(0);
                expect(ungated).toEqual([]);
            },
        );

        it("keeps the ten §5.3 subsections in the specification's order, none hidden", async () => {
            // Arrange
            const { schema } = await loadDefinition();

            // Act
            const subsections = (
                findSection(
                    schema.sections.map((root) => ({
                        kind: "section" as const,
                        section: root,
                    })),
                    "5.3",
                )?.children ?? []
            ).flatMap((child) =>
                child.kind === "section" ? [child.section] : [],
            );

            // Assert
            expect(subsections.map((section) => section.id)).toEqual(
                Array.from({ length: 10 }, (_, index) => `5.3.${index + 1}`),
            );
            expect(
                subsections.filter((section) => section.visibleWhen),
            ).toEqual([]);
        });

        it("reports «било» from the original and «става» from the amendment", async () => {
            // Arrange
            const { bindings } = await loadDefinition();

            // Act
            const previousSourceId = sourceIdOf(
                bindings,
                "change.concessionValue.previous",
            );
            const newSourceId = sourceIdOf(
                bindings,
                "change.concessionValue.new",
            );

            // Assert
            expect(previousSourceId).toBe("original.contractValueEur");
            expect(newSourceId).toBe("concession.contractValueEur");
        });

        // EUC002 §5.3.3 reports the kind of the works through their CPV
        // classification and their volume separately, each behind its own
        // checkbox, and §5.3.3's toggle fires on any of the three facets. A facet
        // the notice cannot show is a change the register announces and then does
        // not describe.
        it("reports all three §5.3.3 facets, the CPV pair behind «вид» and the volume pair behind «обем»", async () => {
            // Arrange
            const { schema, bindings } = await loadDefinition();

            // Act
            const pairs = [
                [
                    "change.works.mainCpvCode.previous",
                    "change.works.mainCpvCode.new",
                    "change.works.typeChanged",
                ],
                [
                    "change.works.additionalCpvCodes.previous.code",
                    "change.works.additionalCpvCodes.new.code",
                    "change.works.typeChanged",
                ],
                [
                    "change.works.volume.previous",
                    "change.works.volume.new",
                    "change.works.volumeChanged",
                ],
            ].map(([previousNodeId, newNodeId, checkboxId]) => {
                const gate = new Set<string>();
                const previousNode = schema.nodes[previousNodeId];
                const previousGate =
                    previousNode?.constraints?.visibleWhen ??
                    findSection(
                        schema.sections.map((root) => ({
                            kind: "section" as const,
                            section: root,
                        })),
                        previousNodeId.replace(/\.code$/, ""),
                    )?.visibleWhen;
                if (previousGate) {
                    collectPredicateFieldIds(previousGate, gate);
                }

                return [
                    sourceIdOf(bindings, previousNodeId),
                    sourceIdOf(bindings, newNodeId),
                    gate.has(checkboxId),
                ];
            });

            // Assert
            expect(pairs).toEqual([
                ["original.mainCpvCode", "concession.mainCpvCode", true],
                [
                    "original.additionalCpvCodes",
                    "concession.additionalCpvCodes",
                    true,
                ],
                ["original.worksVolume", "concession.worksVolume", true],
            ]);
        });

        // §5.3.4 splits into a replacement half and an existing-services half,
        // each behind its own derived yes/no, so a table never opens over the
        // other half's rows.
        it("derives the two §5.3.4 sub-toggles and gates each services table on its own", async () => {
            // Arrange
            const { schema, bindings } = await loadDefinition();
            const roots = schema.sections.map((root) => ({
                kind: "section" as const,
                section: root,
            }));

            // Act
            const gates = [
                "change.services.removed",
                "change.services.added",
                "change.services.changed",
            ].map((sectionId) => {
                const fieldIds = new Set<string>();
                const predicate = findSection(roots, sectionId)?.visibleWhen;
                if (predicate) {
                    collectPredicateFieldIds(predicate, fieldIds);
                }

                return [...fieldIds];
            });

            // Assert
            expect(
                schema.nodes["change.services.hasReplacement"]?.readOnly,
            ).toBe(true);
            expect(sourceIdOf(bindings, "change.services.hasReplacement")).toBe(
                "amendmentChange.servicesReplacement",
            );
            expect(
                schema.nodes["change.services.hasExistingChange"]?.readOnly,
            ).toBe(true);
            expect(
                sourceIdOf(bindings, "change.services.hasExistingChange"),
            ).toBe("amendmentChange.existingServicesChange");
            expect(gates).toEqual([
                ["change.services.hasReplacement"],
                ["change.services.hasReplacement"],
                ["change.services.hasExistingChange"],
            ]);
        });

        // EUC002 §5.3.9 publishes the new concessionaire only. Its identity is
        // the register's — the amendment's own concessionaire — and is required
        // exactly when the toggle says the concessionaire changed.
        it("binds the new concessionaire's identity and requires it only on a change of concessionaire", async () => {
            // Arrange
            const { schema, bindings } = await loadDefinition();
            const expectedGate = {
                op: "eq",
                field: { id: "changes.concessionaire", absolute: false },
                value: "yes",
            };

            // Act
            const identity = [
                "change.concessionaire.newName",
                "change.concessionaire.newRegistrationData",
                "change.concessionaire.newNationality",
            ].map((nodeId) => [
                sourceIdOf(bindings, nodeId),
                schema.nodes[nodeId]?.constraints?.requiredWhen,
            ]);

            // Assert
            expect(identity).toEqual([
                ["concession.concessionaireName", expectedGate],
                ["concession.concessionaireRegistrationData", expectedGate],
                ["concession.concessionaireNationality", expectedGate],
            ]);
            expect(
                schema.nodes["change.concessionaire.previousName"],
            ).toBeUndefined();
        });

        // EUC002 §6.2: the project text is required exactly when the concession
        // states it is EU funded, which is also the entity's own invariant — so
        // the notice can never carry an affirmative answer with nothing behind
        // it.
        it("requires the EU project information only when the concession says it is EU funded", async () => {
            // Arrange
            const { schema } = await loadDefinition();

            // Act
            const constraints =
                schema.nodes["euFundedProject.info"]?.constraints;

            // Assert
            const expected = {
                op: "eq",
                field: { id: "euFundedProject", absolute: false },
                value: "yes",
            };
            expect(constraints?.visibleWhen).toEqual(expected);
            expect(constraints?.requiredWhen).toEqual(expected);
        });

        it("leaves exactly the author-entered set unbound", async () => {
            // Arrange
            const { schema, bindings } = await loadDefinition();
            const boundNodeIds = new Set(
                bgProvider.listReadOnlyNodeIds?.(formKey) ?? [],
            );

            // Act
            const unbound = Object.keys(schema.nodes)
                .filter((nodeId) => !boundNodeIds.has(nodeId))
                .sort();

            // Assert
            expect(unbound).toEqual([...authorEnteredNodeIds].sort());
            for (const nodeId of authorEnteredNodeIds) {
                expect(sourceIdOf(bindings, nodeId)).toBeUndefined();
            }
        });

        // EUC002 asks for the CPV classification where the concession has one,
        // and names the sea beach as a case that does; the gate is §3.1's own
        // value — not the concession's law, which is not a field on this form.
        it("shows the optional CPV classification for a works, services or sea-beach concession and hides it otherwise", async () => {
            // Arrange
            const { schema } = await loadDefinition();
            const mainCpvNode = schema.nodes["concessionSubject.mainCpvCode"];

            // Act
            const visibleWhen = mainCpvNode?.constraints?.visibleWhen;

            // Assert
            expect(mainCpvNode?.nomenclature).toEqual({ source: "cpv" });
            expect(visibleWhen).toEqual({
                op: "in",
                field: { id: "concessionSubject.kind", absolute: false },
                values: ["construction", "services", "seaBeach"],
            });
            expect(mainCpvNode?.constraints?.requiredWhen).toBeUndefined();
            expect(mainCpvNode?.constraints?.required).toBeUndefined();
        });

        it("offers §3.1 the register's own subject kinds, the legacy ones included", async () => {
            // Arrange
            const { schema } = await loadDefinition();

            // Act
            const options = schema.nodes[
                "concessionSubject.kind"
            ]?.options?.map((option) => option.value);

            // Assert
            expect(options).toEqual([
                "construction",
                "services",
                "use",
                "mineralWater",
                "seaBeach",
                "undergroundResources",
                "naturalResources",
                ...legacySubjectKinds,
            ]);
        });

        it("offers the legacy subject kinds only for a migrated concession", async () => {
            // Arrange
            const { schema, bindings } = await loadDefinition();

            // Act
            const legacyOptions = schema.nodes[
                "concessionSubject.kind"
            ]?.options?.filter((option) =>
                legacySubjectKinds.includes(option.value),
            );

            // Assert
            expect(legacyOptions?.map((option) => option.visibleWhen)).toEqual(
                legacySubjectKinds.map(() => ({
                    op: "eq",
                    field: { id: "concessionIsMigrated", absolute: true },
                    value: "yes",
                })),
            );
            expect(sourceIdOf(bindings, "concessionIsMigrated")).toBe(
                "concession.isMigratedCode",
            );
            expect(schema.nodes.concessionIsMigrated?.hidden).toBe(true);
        });

        it("binds the grantor's name to the amendment copy's concedent name", async () => {
            // Arrange
            const { bindings } = await loadDefinition();

            // Act
            const sourceId = sourceIdOf(bindings, "grantor.name");

            // Assert
            expect(sourceId).toBe("concession.concedentName");
        });

        // EUC002 §3.4 asks for the NUTS code of the main place of performance
        // alone, which the register defines as the first site by sort order.
        it("binds §3.4 to the primary site's NUTS code", async () => {
            // Arrange
            const { schema, bindings } = await loadDefinition();

            // Act
            const node = schema.nodes["mainPlaceOfPerformance.nutsCode"];

            // Assert
            expect(node?.nomenclature).toEqual({ source: "nuts" });
            expect(
                sourceIdOf(bindings, "mainPlaceOfPerformance.nutsCode"),
            ).toBe("concession.objectNutsCode");
            expect(
                schema.nodes["placesOfPerformance.nutsCode"],
            ).toBeUndefined();
        });

        // EUC002 §5.2 is shown only for a subsequent modification, and its
        // «Не е приложимо» stands in for the publications of a contract that
        // predates ЗК of 2018.
        it("shows §5.2 only for a subsequent modification and lets «Не е приложимо» replace the publications", async () => {
            // Arrange
            const { schema } = await loadDefinition();
            const roots = schema.sections.map((root) => ({
                kind: "section" as const,
                section: root,
            }));

            // Act
            const previousPublications = findSection(roots, "5.2");
            const rule = schema.rules?.find(
                (candidate) =>
                    candidate.ruleId ===
                    "previousPublicationsRequiredForSubsequentAmendment",
            );
            const ruleFieldIds = new Set<string>();
            if (rule) {
                collectPredicateFieldIds(rule.mustHold, ruleFieldIds);
            }

            // Assert
            expect(previousPublications?.visibleWhen).toEqual({
                op: "eq",
                field: { id: "amendmentSequenceType", absolute: false },
                value: "subsequent",
            });
            expect([...ruleFieldIds].sort()).toEqual([
                "amendmentSequenceType",
                "previousPublications.number",
                "previousPublicationsNotApplicable",
            ]);
        });

        it("carries the six cross-field rules the specification states", async () => {
            // Arrange
            const { schema } = await loadDefinition();

            // Act
            const ruleIds = schema.rules?.map((rule) => rule.ruleId);

            // Assert
            expect(ruleIds).toEqual([
                "amendmentGroundsRequired",
                "previousPublicationsRequiredForSubsequentAmendment",
                "worksChangeScopeRequired",
                "otherContractChangesRequired",
                "atLeastOneChangeReported",
                "reviewDeadlineInformationRequired",
            ]);
        });

        it("locks only the concedent-managed answers through the seed", () => {
            // Act
            const readOnlyKeys =
                bgProvider.listReadOnlyNodeKeys?.(formKey) ?? [];

            // Assert
            expect([...readOnlyKeys].sort()).toEqual(
                [...buildConcessionAmendmentNoticeReadOnlyNodeKeys()].sort(),
            );
            expect(readOnlyKeys).toHaveLength(8);
        });
    });
});

describe("bgProvider.supportsCorrigendum for the amendment notice", () => {
    describe("success", () => {
        // A contract modification is not a correction of a notice; it is a new
        // notice about a changed contract, so the correction path stays closed by
        // construction rather than by circumstance.
        it("returns false", () => {
            // Act
            const supported = bgProvider.supportsCorrigendum?.(formKey);

            // Assert
            expect(supported).toBe(false);
        });
    });
});

describe("evaluatePublicationFormRules for the §3.1 legacy subject kinds", () => {
    const checkedAt = "2026-01-01T00:00:00.000Z";

    async function subjectKindIssuesFor(
        values: Record<string, string>,
    ): Promise<readonly PublicationFormValidationIssue[]> {
        const { schema } = await loadDefinition();

        return evaluatePublicationFormRules(
            schema,
            {
                formKey,
                providerVersion: "v1",
                values: Object.fromEntries(
                    Object.entries(values).map(([nodeId, value]) => [
                        answerKey(nodeId),
                        value,
                    ]),
                ),
                repeatableInstances: {},
            },
            checkedAt,
        ).issues.filter(
            (issue) => issue.nodeKey === answerKey("concessionSubject.kind"),
        );
    }

    describe("success", () => {
        it("rejects a legacy subject kind for a concession that is not migrated", async () => {
            // Act
            const issues = await subjectKindIssuesFor({
                concessionIsMigrated: "no",
                "concessionSubject.kind": "legacyConstructionZk2006",
            });

            // Assert
            expect(issues.map((issue) => issue.ruleId)).toEqual([
                "constraint.option",
            ]);
        });

        it("accepts a legacy subject kind for a migrated concession", async () => {
            // Act
            const issues = await subjectKindIssuesFor({
                concessionIsMigrated: "yes",
                "concessionSubject.kind": "legacyConstructionZk2006",
            });

            // Assert
            expect(issues).toEqual([]);
        });
    });
});
