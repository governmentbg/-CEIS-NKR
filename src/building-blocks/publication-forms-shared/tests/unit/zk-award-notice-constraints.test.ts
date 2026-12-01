import { describe, expect, it } from "vitest";

import { zkAwardNoticeV1 } from "../../application/providers/bg/definitions/generated/zk-award-notice.v1.generated";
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
        formKey: zkAwardNoticeV1.formKey,
        providerVersion: zkAwardNoticeV1.version,
        values: Object.fromEntries(
            Object.entries(values).map(([nodeId, value]) => [
                answerKey(nodeId),
                value,
            ]),
        ) as Record<PublicationFormAnswerKey, PublicationFormAnswerValue>,
        repeatableInstances,
    };
}

function requiredNodeKeys(
    values: Record<string, PublicationFormAnswerValue>,
    repeatableInstances: Record<string, number> = {},
): readonly (string | undefined)[] {
    return evaluatePublicationFormRules(
        zkAwardNoticeV1.schema,
        answersWith(values, repeatableInstances),
        checkedAt,
    )
        .issues.filter((issue) => issue.ruleId === "constraint.required")
        .map((issue) => issue.nodeKey);
}

describe("evaluatePublicationFormRules for the ЗК award notice", () => {
    describe("success", () => {
        it("asks for the remuneration format when the one-off amount is empty", () => {
            // Act
            const required = requiredNodeKeys({
                "concessionRemuneration.isDue": "yes",
                "concessionRemuneration.oneTimePayment": "yes",
            });

            // Assert
            expect(required).toContain(
                answerKey("concessionRemuneration.oneTimePayment.format"),
            );
        });

        it("stops asking for the format once the one-off amount is given", () => {
            // Act
            const required = requiredNodeKeys({
                "concessionRemuneration.isDue": "yes",
                "concessionRemuneration.oneTimePayment": "yes",
                "concessionRemuneration.oneTimePayment.amountEurExclVat":
                    "150000",
            });

            // Assert
            expect(required).not.toContain(
                answerKey("concessionRemuneration.oneTimePayment.format"),
            );
        });

        it("asks for neither the amount nor the format unconditionally", () => {
            // Act
            const required = requiredNodeKeys({});

            // Assert
            expect(required).not.toContain(
                answerKey(
                    "concessionRemuneration.annualMinimumPayment.amountEurExclVat",
                ),
            );
            expect(required).not.toContain(
                answerKey("concessionRemuneration.annualMinimumPayment.format"),
            );
        });

        it("leaves the whole remuneration tree alone while no remuneration is due", () => {
            // Act
            const required = requiredNodeKeys({
                "concessionRemuneration.isDue": "no",
            });

            // Assert
            expect(required).not.toContain(
                answerKey("concessionRemuneration.oneTimePayment"),
            );
            expect(required).not.toContain(
                answerKey("concessionRemuneration.gracePeriod"),
            );
        });

        it("asks for the grace-period length once a grace period is offered", () => {
            // Act
            const required = requiredNodeKeys({
                "concessionRemuneration.isDue": "yes",
                "concessionRemuneration.gracePeriod": "yes",
            });

            // Assert
            expect(required).toContain(
                answerKey("concessionRemuneration.gracePeriod.months"),
            );
        });

        it("asks for the works description when the register classifies the subject as works", () => {
            // Act
            const required = requiredNodeKeys({
                "concessionSubject.type": "construction",
            });

            // Assert
            expect(required).toContain(
                answerKey("constructionInfo.descriptionAndScope"),
            );
        });

        it("asks nothing about works for a services concession", () => {
            // Act
            const required = requiredNodeKeys({
                "concessionSubject.type": "services",
            });

            // Assert
            expect(required).not.toContain(
                answerKey("constructionInfo.descriptionAndScope"),
            );
        });

        it("asks for the not-in-force marker while the bound entry date is empty", () => {
            // Act
            const required = requiredNodeKeys({});

            // Assert
            expect(required).toContain(
                answerKey("concessionContractInfo.notEnteredIntoForce"),
            );
        });

        it("drops the not-in-force marker once the contract has an entry date", () => {
            // Act
            const required = requiredNodeKeys({
                "concessionContractInfo.entryIntoForceDate": "2026-09-01",
            });

            // Assert
            expect(required).not.toContain(
                answerKey("concessionContractInfo.notEnteredIntoForce"),
            );
        });

        it("asks whether subcontractors are named only once the concessionaire uses some", () => {
            // Act
            const withoutSubcontractors = requiredNodeKeys({
                "subcontractorInfo.usesSubcontractors": "no",
            });
            const withSubcontractors = requiredNodeKeys({
                "subcontractorInfo.usesSubcontractors": "yes",
            });

            // Assert
            expect(withoutSubcontractors).not.toContain(
                answerKey("subcontractorInfo.hasNamedSubcontractors"),
            );
            expect(withSubcontractors).toContain(
                answerKey("subcontractorInfo.hasNamedSubcontractors"),
            );
        });

        it("asks each named subcontractor's row for a name once the group is open", () => {
            // Act
            const required = requiredNodeKeys(
                {
                    "subcontractorInfo.usesSubcontractors": "yes",
                    "subcontractorInfo.hasNamedSubcontractors": "yes",
                },
                {
                    [repeatableInstanceKey(
                        "subcontractorInfo.namedSubcontractors",
                        "0",
                    )]: 1,
                },
            );

            // Assert
            expect(required).toContain(
                answerKey("subcontractorInfo.namedSubcontractors.name", "0.0"),
            );
        });

        it("asks nothing of the named-subcontractor rows while the group is closed", () => {
            // Act
            const required = requiredNodeKeys(
                { "subcontractorInfo.usesSubcontractors": "no" },
                {
                    [repeatableInstanceKey(
                        "subcontractorInfo.namedSubcontractors",
                        "0",
                    )]: 1,
                },
            );

            // Assert
            expect(required).not.toContain(
                answerKey("subcontractorInfo.namedSubcontractors.name", "0.0"),
            );
        });

        it("asks for the group representative only for a concessionaire that is a group", () => {
            // Act
            const asGroup = requiredNodeKeys({
                "concessionaireInfo.isGroup": "yes",
            });
            const asSinglePerson = requiredNodeKeys({
                "concessionaireInfo.isGroup": "no",
            });

            // Assert
            expect(asGroup).toContain(
                answerKey("concessionaireInfo.groupRepresentative"),
            );
            expect(asSinglePerson).not.toContain(
                answerKey("concessionaireInfo.groupRepresentative"),
            );
        });

        it("asks for the project information only for an EU-funded concession", () => {
            // Act
            const funded = requiredNodeKeys({ euFundedProject: "yes" });
            const notFunded = requiredNodeKeys({ euFundedProject: "no" });

            // Assert
            expect(funded).toContain(answerKey("euFundedProject.projectInfo"));
            expect(notFunded).not.toContain(
                answerKey("euFundedProject.projectInfo"),
            );
        });

        it("never asks for the other-information textarea, which the specification leaves optional", () => {
            // Act
            const required = requiredNodeKeys({});

            // Assert
            expect(required).not.toContain(
                answerKey("otherConcessionInformation"),
            );
        });
    });
});

describe("evaluatePublicationFormRules for the ЗК award notice's legacy subjects", () => {
    function subjectIssueRuleIds(
        values: Record<string, PublicationFormAnswerValue>,
    ): readonly string[] {
        return evaluatePublicationFormRules(
            zkAwardNoticeV1.schema,
            answersWith(values),
            checkedAt,
        )
            .issues.filter(
                (issue) =>
                    issue.nodeKey === answerKey("concessionSubject.type"),
            )
            .map((issue) => issue.ruleId);
    }

    describe("success", () => {
        it("rejects a legacy subject for a concession that is not migrated", () => {
            // Act
            const raised = subjectIssueRuleIds({
                concessionIsMigrated: "no",
                "concessionSubject.type": "legacyConstructionZk2006",
            });

            // Assert
            expect(raised).toEqual(["constraint.option"]);
        });

        it("accepts a legacy subject for a migrated concession", () => {
            // Act
            const raised = subjectIssueRuleIds({
                concessionIsMigrated: "yes",
                "concessionSubject.type": "legacyConstructionZk2006",
            });

            // Assert
            expect(raised).toEqual([]);
        });
    });
});
