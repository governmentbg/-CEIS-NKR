import { describe, expect, it } from "vitest";

import { bgp001V1 } from "../../application/providers/bg/definitions/generated/bgp001.v1.generated";
import {
    answerKey,
    evaluatePublicationFormRules,
    type PublicationFormAnswerKey,
    type PublicationFormAnswers,
    type PublicationFormAnswerValue,
} from "../../domain";

const checkedAt = "2026-01-01T00:00:00.000Z";

function answersWith(
    values: Record<string, PublicationFormAnswerValue>,
    repeatableInstances: Record<string, number> = {},
): PublicationFormAnswers {
    return {
        formKey: bgp001V1.formKey,
        providerVersion: bgp001V1.version,
        values: Object.fromEntries(
            Object.entries(values).map(([nodeId, value]) => [
                answerKey(nodeId),
                value,
            ]),
        ) as Record<PublicationFormAnswerKey, PublicationFormAnswerValue>,
        repeatableInstances,
    };
}

function ruleIds(
    values: Record<string, PublicationFormAnswerValue>,
    repeatableInstances: Record<string, number> = {},
): readonly string[] {
    return evaluatePublicationFormRules(
        bgp001V1.schema,
        answersWith(values, repeatableInstances),
        checkedAt,
    ).issues.map((issue) => issue.ruleId);
}

function requiredNodeKeys(
    values: Record<string, PublicationFormAnswerValue>,
    repeatableInstances: Record<string, number> = {},
): readonly (string | undefined)[] {
    return evaluatePublicationFormRules(
        bgp001V1.schema,
        answersWith(values, repeatableInstances),
        checkedAt,
    )
        .issues.filter((issue) => issue.ruleId === "constraint.required")
        .map((issue) => issue.nodeKey);
}

describe("evaluatePublicationFormRules for bgp001 form-level rules", () => {
    describe("success", () => {
        it("raises communicationMeansRequired when no means is selected", () => {
            // Act
            const raised = ruleIds({});

            // Assert
            expect(raised).toContain("communicationMeansRequired");
        });

        it("clears communicationMeansRequired once one means is selected", () => {
            // Act
            const raised = ruleIds({ "communicationMeans.postal": "true" });

            // Assert
            expect(raised).not.toContain("communicationMeansRequired");
        });

        it("treats an explicitly unchecked means as not selected", () => {
            // Act
            const raised = ruleIds({
                "communicationMeans.electronic": "false",
                "communicationMeans.postal": "false",
                "communicationMeans.handDelivery": "false",
            });

            // Assert
            expect(raised).toContain("communicationMeansRequired");
        });

        // The grantor type is prefilled from the concedent, which the app cannot
        // yet record as a joint concession authority. The rule is authored ahead
        // of that, so these two cases drive the predicate directly.
        it("raises jointConcessionAuthoritiesRequired for a joint grantor naming one authority", () => {
            // Act
            const raised = ruleIds(
                {
                    "grantor.type": "jointConcessionAuthority",
                    "grantor.jointAuthorities.authority": "Община Варна",
                },
                { "grantor.jointAuthorities#0": 1 },
            );

            // Assert
            expect(raised).toContain("jointConcessionAuthoritiesRequired");
        });

        it("clears jointConcessionAuthoritiesRequired for a non-joint grantor", () => {
            // Act
            const raised = ruleIds({ "grantor.type": "mayor" });

            // Assert
            expect(raised).not.toContain("jointConcessionAuthoritiesRequired");
        });

        it("raises mainServicesEstimatedPricesRequired when no service is priced", () => {
            // Act
            const raised = ruleIds({});

            // Assert
            expect(raised).toContain("mainServicesEstimatedPricesRequired");
        });

        it("clears mainServicesEstimatedPricesRequired once a service is priced", () => {
            // Act
            const raised = ruleIds({
                "mainServicesEstimatedPrices.serviceName": "Паркиране",
            });

            // Assert
            expect(raised).not.toContain("mainServicesEstimatedPricesRequired");
        });

        it("raises performanceGuaranteeItemsRequired when guarantees are required but none listed", () => {
            // Act
            const raised = ruleIds({ performanceGuarantees: "yes" });

            // Assert
            expect(raised).toContain("performanceGuaranteeItemsRequired");
        });

        it("clears performanceGuaranteeItemsRequired when no guarantees are required", () => {
            // Act
            const raised = ruleIds({ performanceGuarantees: "no" });

            // Assert
            expect(raised).not.toContain("performanceGuaranteeItemsRequired");
        });

        it("raises otherSecurityItemsRequired when other securities are required but none listed", () => {
            // Act
            const raised = ruleIds({ otherSecurities: "yes" });

            // Assert
            expect(raised).toContain("otherSecurityItemsRequired");
        });

        it("clears otherSecurityItemsRequired once a security is listed", () => {
            // Act
            const raised = ruleIds({
                otherSecurities: "yes",
                "otherSecurities.items.typeAndSecuredObligation":
                    "Запис на заповед",
            });

            // Assert
            expect(raised).not.toContain("otherSecurityItemsRequired");
        });

        it("raises documentationAccessRequired when no access option is chosen", () => {
            // Act
            const raised = ruleIds({});

            // Assert
            expect(raised).toContain("documentationAccessRequired");
        });

        it("clears documentationAccessRequired for full NKR access", () => {
            // Act
            const raised = ruleIds({
                "concessionDocumentationAccess.nkrFullAccess": "true",
            });

            // Assert
            expect(raised).not.toContain("documentationAccessRequired");
        });

        it("raises documentationAccessMutualExclusion for redacted documentation combined with full access", () => {
            // Act
            const raised = ruleIds({
                "concessionDocumentationAccess.nkrFullAccess": "true",
                "concessionDocumentationAccess.redactedDocumentation": "true",
            });

            // Assert
            expect(raised).toContain("documentationAccessMutualExclusion");
        });

        it("clears documentationAccessMutualExclusion for redacted documentation alone", () => {
            // Act
            const raised = ruleIds({
                "concessionDocumentationAccess.redactedDocumentation": "true",
                "concessionDocumentationAccess.redactedAccessDescription":
                    "Достъп в сградата на общината.",
            });

            // Assert
            expect(raised).not.toContain("documentationAccessMutualExclusion");
        });

        it("reads an additional url left ticked behind unticked full access as not selected", () => {
            // Act
            const raised = ruleIds({
                "concessionDocumentationAccess.additionalUrlSelected": "true",
                "concessionDocumentationAccess.redactedDocumentation": "true",
                "concessionDocumentationAccess.redactedAccessDescription":
                    "Достъп в сградата на общината.",
            });

            // Assert
            expect(raised).not.toContain(
                "documentationAdditionalUrlRequiresNkrFullAccess",
            );
            expect(raised).not.toContain("documentationAccessMutualExclusion");
        });

        it("raises documentationAccessRequired when the only option ticked is hidden", () => {
            // Act
            const raised = ruleIds({
                "concessionDocumentationAccess.additionalUrlSelected": "true",
            });

            // Assert
            expect(raised).toContain("documentationAccessRequired");
        });

        it("clears documentationAdditionalUrlRequiresNkrFullAccess when full access is also selected", () => {
            // Act
            const raised = ruleIds({
                "concessionDocumentationAccess.nkrFullAccess": "true",
                "concessionDocumentationAccess.additionalUrlSelected": "true",
                "concessionDocumentationAccess.additionalUrl":
                    "https://varna.bg/concessions",
            });

            // Assert
            expect(raised).not.toContain(
                "documentationAdditionalUrlRequiresNkrFullAccess",
            );
        });

        it("raises submissionDeadlinePlacesRequired when no place is selected", () => {
            // Act
            const raised = ruleIds({});

            // Assert
            expect(raised).toContain("submissionDeadlinePlacesRequired");
        });

        it("clears submissionDeadlinePlacesRequired once a place is selected", () => {
            // Act
            const raised = ruleIds({
                "submissionDeadline.places.grantorAddress": "true",
            });

            // Assert
            expect(raised).not.toContain("submissionDeadlinePlacesRequired");
        });

        it("clears the 25-day rule when the deadline is exactly 25 days after the gazette date", () => {
            // Act
            const raised = ruleIds({
                stateGazetteSubmissionDate: "2026-03-02",
                "submissionDeadline.date": "2026-03-27",
            });

            // Assert
            expect(raised).not.toContain(
                "submissionDeadlineMinimum25DaysAfterStateGazetteSubmission",
            );
        });

        it("raises the 25-day rule one day short of the minimum", () => {
            // Act
            const raised = ruleIds({
                stateGazetteSubmissionDate: "2026-03-02",
                "submissionDeadline.date": "2026-03-26",
            });

            // Assert
            expect(raised).toContain(
                "submissionDeadlineMinimum25DaysAfterStateGazetteSubmission",
            );
        });

        it("raises the 25-day rule while either date is still unanswered", () => {
            // Act
            const raised = ruleIds({
                "submissionDeadline.date": "2026-03-27",
            });

            // Assert
            expect(raised).toContain(
                "submissionDeadlineMinimum25DaysAfterStateGazetteSubmission",
            );
        });

        it("clears submissionDeadlineInFuture for a deadline after the day of the check", () => {
            // Act
            const raised = ruleIds({
                "submissionDeadline.date": "2026-01-02",
            });

            // Assert
            expect(raised).not.toContain("submissionDeadlineInFuture");
        });

        it("raises submissionDeadlineInFuture for a deadline on the day of the check", () => {
            // Act
            const raised = ruleIds({
                "submissionDeadline.date": "2026-01-01",
            });

            // Assert
            expect(raised).toContain("submissionDeadlineInFuture");
        });

        it("raises submissionDeadlineInFuture for a deadline that has passed", () => {
            // Act
            const raised = ruleIds({
                "submissionDeadline.date": "2025-12-31",
            });

            // Assert
            expect(raised).toContain("submissionDeadlineInFuture");
        });

        it("clears submissionDeadlineInFuture for a corrigendum restating a deadline that has passed", () => {
            // Act
            const raised = ruleIds({
                "submissionDeadline.date": "2025-12-31",
                "change.correctedNoticeVersionIdentifier":
                    "11111111-1111-4111-8111-111111111111-01",
            });

            // Assert
            expect(raised).not.toContain("submissionDeadlineInFuture");
        });

        it("anchors submissionDeadlineInFuture to the deadline field", () => {
            // Act
            const report = evaluatePublicationFormRules(
                bgp001V1.schema,
                answersWith({ "submissionDeadline.date": "2025-12-31" }),
                checkedAt,
            );

            // Assert
            expect(
                report.issues.find(
                    (issue) => issue.ruleId === "submissionDeadlineInFuture",
                )?.nodeKey,
            ).toBe("submissionDeadline.date#0");
        });

        it("raises awardCriteriaRequired when the procedure bound no criteria", () => {
            // Act
            const raised = ruleIds({});

            // Assert
            expect(raised).toContain("awardCriteriaRequired");
        });

        it("clears awardCriteriaRequired once a bound criterion row exists", () => {
            // Act
            const raised = ruleIds(
                { "awardCriteria.criterion": "Най-високо възнаграждение" },
                { "awardCriteria#0": 1 },
            );

            // Assert
            expect(raised).not.toContain("awardCriteriaRequired");
        });
    });
});

describe("evaluatePublicationFormRules for bgp001 conditional requirements", () => {
    describe("success", () => {
        it("requires the territory description for a works concession", () => {
            // Act
            const missing = requiredNodeKeys({
                "concessionSubject.type": "construction",
            });

            // Assert
            expect(missing).toContain("concessionTerritory.shortDescription#0");
        });

        it("does not require the territory description for a services concession", () => {
            // Act
            const missing = requiredNodeKeys({
                "concessionSubject.type": "services",
            });

            // Assert
            expect(missing).not.toContain(
                "concessionTerritory.shortDescription#0",
            );
        });

        it("requires the economic-balance description only once the risk is affirmed", () => {
            // Act
            const affirmed = requiredNodeKeys({ economicBalanceRisk: "yes" });
            const denied = requiredNodeKeys({
                economicBalanceRisk: "noOtherThanArt123_2",
            });

            // Assert
            expect(affirmed).toContain("economicBalanceRisk.description#0");
            expect(denied).not.toContain("economicBalanceRisk.description#0");
        });

        it("requires the other email address only while its checkbox is checked", () => {
            // Act
            const checked = requiredNodeKeys({
                "communicationMeans.electronic": "true",
                "communicationMeans.electronic.otherEmailSelected": "true",
            });
            const unchecked = requiredNodeKeys({
                "communicationMeans.electronic": "true",
            });

            // Assert
            expect(checked).toContain(
                "communicationMeans.electronic.otherEmail#0",
            );
            expect(unchecked).not.toContain(
                "communicationMeans.electronic.otherEmail#0",
            );
        });

        it("raises no issue for the bound special permission or membership condition", () => {
            // Act
            const missing = requiredNodeKeys({});

            // Assert
            expect(missing).not.toContain(
                "participationConditions.specialPermissionOrMembership#0",
            );
        });

        it("raises no issue for a bound read-only group the procedure left empty", () => {
            // Act
            const missing = requiredNodeKeys({});

            // Assert
            expect(missing).not.toContain("awardCriteria.criterion#0");
        });

        // A non-joint procedure resolves the grantor type to minister or mayor, so
        // the joint block is both hidden and unbound and its "at least two
        // authorities" rule short-circuits on its `ne` operand.
        it("raises no joint-authorities issue for a procedure that is not joint", () => {
            // Act
            const raised = ruleIds({ "grantor.type": "mayor" });

            // Assert
            expect(raised).not.toContain("jointConcessionAuthoritiesRequired");
        });

        it("satisfies the joint-authorities rule from the two bound authority rows", () => {
            // Act
            const raised = ruleIds(
                {
                    "grantor.type": "jointConcessionAuthority",
                    "grantor.jointAuthorities.authority#0.0":
                        "Министър на туризма",
                    "grantor.jointAuthorities.authorityType#0.0": "Министър",
                    "grantor.jointAuthorities.authority#0.1":
                        "Кмет на община Варна",
                    "grantor.jointAuthorities.authorityType#0.1":
                        "Кмет на община",
                },
                { "grantor.jointAuthorities#0": 2 },
            );

            // Assert
            expect(raised).not.toContain("jointConcessionAuthoritiesRequired");
        });
    });
});

describe("bgp001 concession territory bindings", () => {
    describe("success", () => {
        it("binds the territory description to the procedure's concession territory", () => {
            // Act
            const binding = bgp001V1.bindings.find(
                (candidate) =>
                    "nodeKey" in candidate &&
                    candidate.nodeKey ===
                        answerKey("concessionTerritory.shortDescription"),
            );

            // Assert
            expect(binding).toEqual({
                nodeKey: answerKey("concessionTerritory.shortDescription"),
                sourceId: "procedure.concessionTerritory",
            });
            expect(bgp001V1.readOnlyNodeIds).toContain(
                "concessionTerritory.shortDescription",
            );
        });

        it("leaves the territory identifier to the author", () => {
            // Act
            const binding = bgp001V1.bindings.find(
                (candidate) =>
                    "nodeKey" in candidate &&
                    candidate.nodeKey ===
                        answerKey("concessionTerritory.identifier"),
            );

            // Assert
            expect(binding).toBeUndefined();
            expect(bgp001V1.readOnlyNodeIds).not.toContain(
                "concessionTerritory.identifier",
            );
        });
    });
});

describe("bgp001 joint grantor bindings", () => {
    describe("success", () => {
        it("binds the grantor type to the procedure's grantor type code", () => {
            // Act
            const binding = bgp001V1.bindings.find(
                (candidate) =>
                    "nodeKey" in candidate &&
                    candidate.nodeKey === answerKey("grantor.type"),
            );

            // Assert
            expect(binding).toEqual({
                nodeKey: answerKey("grantor.type"),
                sourceId: "procedure.grantorTypeCode",
            });
        });

        it("binds both joint authority columns to their procedure sources", () => {
            // Act
            const bindings = bgp001V1.bindings.filter(
                (candidate) =>
                    "sectionId" in candidate &&
                    candidate.sectionId === "grantor.jointAuthorities",
            );

            // Assert
            expect(bindings).toEqual([
                {
                    sectionId: "grantor.jointAuthorities",
                    parentInstancePath: "0",
                    nodeId: "grantor.jointAuthorities.authority",
                    sourceId: "procedure.jointAuthorityNames",
                },
                {
                    sectionId: "grantor.jointAuthorities",
                    parentInstancePath: "0",
                    nodeId: "grantor.jointAuthorities.authorityType",
                    sourceId: "procedure.jointAuthorityTypes",
                },
            ]);
        });

        it("locks the grantor block against the author", () => {
            // Act
            const grantorSection = bgp001V1.schema.sections
                .find((section) => section.id === "1")
                ?.children.flatMap((child) =>
                    child.kind === "section" ? [child.section] : [],
                )
                .find((section) => section.id === "1.1")
                ?.children.flatMap((child) =>
                    child.kind === "section" ? [child.section] : [],
                )
                .find((section) => section.id === "grantor.jointAuthorities");

            // Assert
            expect(grantorSection?.readOnly).toBe(true);
            expect(bgp001V1.schema.nodes["grantor.type"]?.readOnly).toBe(true);
            expect(bgp001V1.readOnlyNodeIds).toContain(
                "grantor.jointAuthorities.authority",
            );
            expect(bgp001V1.readOnlyNodeIds).toContain(
                "grantor.jointAuthorities.authorityType",
            );
        });
    });
});
