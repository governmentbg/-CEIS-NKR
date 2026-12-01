import { describe, expect, it } from "vitest";

import { zuchkAwardNoticeV1 } from "../../application/providers/bg/definitions/generated/zuchk-award-notice.v1.generated";
import {
    answerKey,
    evaluatePublicationFormRules,
    type PublicationFormAnswerKey,
    type PublicationFormAnswers,
    type PublicationFormAnswerValue,
    repeatableInstanceKey,
} from "../../domain";

const checkedAt = "2026-08-14T00:00:00.000Z";

function answersWith(
    values: Record<string, PublicationFormAnswerValue>,
    repeatableInstances: Record<string, number> = {},
): PublicationFormAnswers {
    return {
        formKey: zuchkAwardNoticeV1.formKey,
        providerVersion: zuchkAwardNoticeV1.version,
        values: Object.fromEntries(
            Object.entries(values).map(([nodeKey, value]) => [
                nodeKey.includes("#") ? nodeKey : answerKey(nodeKey),
                value,
            ]),
        ) as Record<PublicationFormAnswerKey, PublicationFormAnswerValue>,
        repeatableInstances,
    };
}

function raisedRuleIds(
    values: Record<string, PublicationFormAnswerValue>,
    repeatableInstances: Record<string, number> = {},
): readonly string[] {
    return evaluatePublicationFormRules(
        zuchkAwardNoticeV1.schema,
        answersWith(values, repeatableInstances),
        checkedAt,
    ).issues.map((issue) => issue.ruleId);
}

function requiredNodeKeys(
    values: Record<string, PublicationFormAnswerValue>,
    repeatableInstances: Record<string, number> = {},
): readonly (string | undefined)[] {
    return evaluatePublicationFormRules(
        zuchkAwardNoticeV1.schema,
        answersWith(values, repeatableInstances),
        checkedAt,
    )
        .issues.filter((issue) => issue.ruleId === "constraint.required")
        .map((issue) => issue.nodeKey);
}

// One row of an authored repeatable group, so the group's own "at least one row"
// rule is satisfied and the row's fields become required.
function oneRowOf(sectionId: string): Record<string, number> {
    return { [repeatableInstanceKey(sectionId, "0")]: 1 };
}

describe("evaluatePublicationFormRules for the ЗУЧК award notice", () => {
    describe("success", () => {
        it("refuses an active beach area above the beach's total area", () => {
            // Act
            const raised = raisedRuleIds({
                seaBeachTotalAreaSqm: "5000",
                seaBeachActiveAreaSqm: "5001",
            });

            // Assert
            expect(raised).toContain("seaBeachActiveAreaWithinTotal");
        });

        it("accepts an active beach area equal to the total area", () => {
            // Act
            const raised = raisedRuleIds({
                seaBeachTotalAreaSqm: "5000",
                seaBeachActiveAreaSqm: "5000",
            });

            // Assert
            expect(raised).not.toContain("seaBeachActiveAreaWithinTotal");
        });

        // An unanswered compareFields operand makes the predicate false, so an
        // unguarded rule would report an area error on an empty form on top of
        // the required issue for the same field.
        it("reports no area error while either area is still empty", () => {
            // Act
            const neitherAnswered = raisedRuleIds({});
            const onlyTotalAnswered = raisedRuleIds({
                seaBeachTotalAreaSqm: "5000",
            });

            // Assert
            expect(neitherAnswered).not.toContain(
                "seaBeachActiveAreaWithinTotal",
            );
            expect(onlyTotalAnswered).not.toContain(
                "seaBeachActiveAreaWithinTotal",
            );
        });

        it("accepts award criteria weights summing to 100", () => {
            // Act
            const raised = raisedRuleIds(
                {
                    [answerKey("awardCriteria.criterionName", "0.0")]:
                        "Годишно възнаграждение",
                    [answerKey("awardCriteria.relativeWeight", "0.0")]: "60",
                    [answerKey("awardCriteria.criterionName", "0.1")]:
                        "Инвестиции",
                    [answerKey("awardCriteria.relativeWeight", "0.1")]: "40",
                },
                { [repeatableInstanceKey("awardCriteria", "0")]: 2 },
            );

            // Assert
            expect(raised).not.toContain("awardCriteriaWeightsSumTo100");
        });

        // `sumInstances` reduces with `+`, so this weighting totals
        // 100.00000000000001 and an exact rule would reject a lawful one for a
        // floating-point artifact the officer cannot see or correct.
        it("accepts a three-criterion weighting whose float sum is not exactly 100", () => {
            // Arrange
            const weights = ["17.28", "54.99", "27.73"];

            // Act
            const raised = raisedRuleIds(
                Object.fromEntries(
                    weights.flatMap((weight, index) => [
                        [
                            answerKey(
                                "awardCriteria.criterionName",
                                `0.${index}`,
                            ),
                            `Критерий ${index + 1}`,
                        ],
                        [
                            answerKey(
                                "awardCriteria.relativeWeight",
                                `0.${index}`,
                            ),
                            weight,
                        ],
                    ]),
                ),
                {
                    [repeatableInstanceKey("awardCriteria", "0")]:
                        weights.length,
                },
            );

            // Assert
            expect(
                weights.reduce((total, weight) => total + Number(weight), 0),
            ).not.toBe(100);
            expect(raised).not.toContain("awardCriteriaWeightsSumTo100");
        });

        it("refuses award criteria weights summing to 90", () => {
            // Act
            const raised = raisedRuleIds(
                {
                    [answerKey("awardCriteria.criterionName", "0.0")]:
                        "Годишно възнаграждение",
                    [answerKey("awardCriteria.relativeWeight", "0.0")]: "90",
                },
                { [repeatableInstanceKey("awardCriteria", "0")]: 1 },
            );

            // Assert
            expect(raised).toContain("awardCriteriaWeightsSumTo100");
        });

        it("reports no weight-sum error while the criteria group is empty", () => {
            // Act
            const raised = raisedRuleIds({});

            // Assert
            expect(raised).not.toContain("awardCriteriaWeightsSumTo100");
            expect(raised).toContain("awardCriteriaRequired");
        });

        it("reports an empty location group and an empty criteria group", () => {
            // Act
            const raised = raisedRuleIds({});

            // Assert
            expect(raised).toContain("seaBeachLocationsRequired");
            expect(raised).toContain("awardCriteriaRequired");
            expect(raised).toContain("concessionaireRepresentativesRequired");
        });

        it("falls silent on the location group once a row names a settlement", () => {
            // Act
            const raised = raisedRuleIds(
                {
                    [answerKey("seaBeachLocations.settlement", "0.0")]:
                        "settlement-id",
                },
                oneRowOf("seaBeachLocations"),
            );

            // Assert
            expect(raised).not.toContain("seaBeachLocationsRequired");
        });

        it("falls silent on the representatives group once a row names a person", () => {
            // Act
            const raised = raisedRuleIds(
                {
                    [answerKey(
                        "concessionaireInfo.representatives.name",
                        "0.0",
                    )]: "Иван Петров",
                },
                oneRowOf("concessionaireInfo.representatives"),
            );

            // Assert
            expect(raised).not.toContain(
                "concessionaireRepresentativesRequired",
            );
        });

        it("reports no subcontracting rows while their gates are unanswered", () => {
            // Act
            const raised = raisedRuleIds({});

            // Assert
            expect(raised).not.toContain("subcontractedActivitiesRequired");
            expect(raised).not.toContain("namedSubcontractorsRequired");
        });

        it("reports an empty activities group once subcontractors are used", () => {
            // Act
            const raised = raisedRuleIds({
                "subcontractorInfo.subcontractingProhibited": "no",
                "subcontractorInfo.usesSubcontractors": "yes",
            });

            // Assert
            expect(raised).toContain("subcontractedActivitiesRequired");
        });

        it("reports an empty named-subcontractor group once specific ones are named", () => {
            // Act
            const raised = raisedRuleIds({
                "subcontractorInfo.subcontractingProhibited": "no",
                "subcontractorInfo.usesSubcontractors": "yes",
                "subcontractorInfo.hasNamedSubcontractors": "yes",
            });

            // Assert
            expect(raised).toContain("namedSubcontractorsRequired");
        });

        it("reports no entry-into-force rows while no conditions are provided for", () => {
            // Act
            const withoutConditions = raisedRuleIds({
                "concessionContractInfo.hasEntryIntoForceConditions": "no",
            });
            const withConditions = raisedRuleIds({
                "concessionContractInfo.hasEntryIntoForceConditions": "yes",
            });

            // Assert
            expect(withoutConditions).not.toContain(
                "entryIntoForceConditionsRequired",
            );
            expect(withConditions).toContain(
                "entryIntoForceConditionsRequired",
            );
        });

        it("asks nothing below the subcontracting prohibition while it holds", () => {
            // Act
            const required = requiredNodeKeys({
                "subcontractorInfo.subcontractingProhibited": "yes",
            });

            // Assert
            expect(required).not.toContain(
                answerKey("subcontractorInfo.usesSubcontractors"),
            );
            expect(required).not.toContain(
                answerKey("subcontractorInfo.hasNamedSubcontractors"),
            );
        });

        it("asks whether subcontractors are used once the prohibition is lifted", () => {
            // Act
            const required = requiredNodeKeys({
                "subcontractorInfo.subcontractingProhibited": "no",
            });

            // Assert
            expect(required).toContain(
                answerKey("subcontractorInfo.usesSubcontractors"),
            );
        });

        // Hidden answers are never pruned, so a chain of single-operand gates
        // would leak: answer "not prohibited", then "uses subcontractors", then
        // flip the first answer, and the groups below would stay visible and
        // required off the stale answers.
        it("asks nothing below a re-imposed prohibition, the stale answers notwithstanding", () => {
            // Arrange — the answers an officer leaves behind after answering the
            // tree and then flipping its top-level question back to "prohibited".
            const staleAnswers = {
                "subcontractorInfo.subcontractingProhibited": "yes",
                "subcontractorInfo.usesSubcontractors": "yes",
                "subcontractorInfo.hasNamedSubcontractors": "yes",
            };

            // Act
            const required = requiredNodeKeys(
                staleAnswers,
                oneRowOf("subcontractorInfo.namedSubcontractors"),
            );
            const raised = raisedRuleIds(
                staleAnswers,
                oneRowOf("subcontractorInfo.namedSubcontractors"),
            );

            // Assert
            expect(required).not.toContain(
                answerKey("subcontractorInfo.usesSubcontractors"),
            );
            expect(required).not.toContain(
                answerKey("subcontractorInfo.hasNamedSubcontractors"),
            );
            expect(required).not.toContain(
                answerKey("subcontractorInfo.namedSubcontractors.name", "0.0"),
            );
            expect(raised).not.toContain("subcontractedActivitiesRequired");
            expect(raised).not.toContain("namedSubcontractorsRequired");
        });

        it("asks each named subcontractor's row for its three columns once the group is open", () => {
            // Act
            const required = requiredNodeKeys(
                {
                    "subcontractorInfo.subcontractingProhibited": "no",
                    "subcontractorInfo.usesSubcontractors": "yes",
                    "subcontractorInfo.hasNamedSubcontractors": "yes",
                },
                oneRowOf("subcontractorInfo.namedSubcontractors"),
            );

            // Assert
            expect(required).toContain(
                answerKey("subcontractorInfo.namedSubcontractors.name", "0.0"),
            );
            expect(required).toContain(
                answerKey(
                    "subcontractorInfo.namedSubcontractors.registrationData",
                    "0.0",
                ),
            );
            expect(required).toContain(
                answerKey(
                    "subcontractorInfo.namedSubcontractors.activities",
                    "0.0",
                ),
            );
        });

        it("asks for the accessories description only once accessories are included", () => {
            // Act
            const withAccessories = requiredNodeKeys({
                hasConcessionObjectAccessories: "yes",
            });
            const withoutAccessories = requiredNodeKeys({
                hasConcessionObjectAccessories: "no",
            });

            // Assert
            expect(withAccessories).toContain(
                answerKey("concessionObjectAccessoriesDescription"),
            );
            expect(withoutAccessories).not.toContain(
                answerKey("concessionObjectAccessoriesDescription"),
            );
        });

        it("asks for the extension length only once extensions are provided for", () => {
            // Act
            const withExtensions = requiredNodeKeys({
                "concessionDuration.hasExtensions": "yes",
            });
            const withoutExtensions = requiredNodeKeys({
                "concessionDuration.hasExtensions": "no",
            });

            // Assert
            expect(withExtensions).toContain(
                answerKey("concessionDuration.extensionMonths"),
            );
            expect(withoutExtensions).not.toContain(
                answerKey("concessionDuration.extensionMonths"),
            );
        });

        it("asks for the consortium representative only for a concessionaire that is a group", () => {
            // Act
            const asConsortium = requiredNodeKeys({
                "concessionaireInfo.participationForm": "consortium",
            });
            const asStandalone = requiredNodeKeys({
                "concessionaireInfo.participationForm": "standalone",
            });

            // Assert
            expect(asConsortium).toContain(
                answerKey("concessionaireInfo.consortiumRepresentative"),
            );
            expect(asStandalone).not.toContain(
                answerKey("concessionaireInfo.consortiumRepresentative"),
            );
        });

        it("asks each of the two decisions for the Държавен вестник issue that promulgated it until both its number and date are given", () => {
            // Arrange
            const gazetteNodeKeys = [
                answerKey("openingDecision.stateGazetteIssueNumber"),
                answerKey("openingDecision.stateGazetteIssueDate"),
                answerKey("awardDecision.stateGazetteIssueNumber"),
                answerKey("awardDecision.stateGazetteIssueDate"),
            ];

            // Act
            const unanswered = requiredNodeKeys({});
            const answered = requiredNodeKeys({
                "openingDecision.stateGazetteIssueNumber": "14",
                "openingDecision.stateGazetteIssueDate": "2026-02-13",
                "awardDecision.stateGazetteIssueNumber": "52",
                "awardDecision.stateGazetteIssueDate": "2026-06-19",
            });

            // Assert
            expect(unanswered).toEqual(expect.arrayContaining(gazetteNodeKeys));
            for (const nodeKey of gazetteNodeKeys) {
                expect(answered).not.toContain(nodeKey);
            }
        });

        it("never asks for the other-information textarea or the beach identifiers, which the specification leaves optional", () => {
            // Act
            const required = requiredNodeKeys({});

            // Assert
            expect(required).not.toContain(
                answerKey("otherConcessionInformation"),
            );
            expect(required).not.toContain(answerKey("seaBeachIdentifiers"));
        });
    });
});
