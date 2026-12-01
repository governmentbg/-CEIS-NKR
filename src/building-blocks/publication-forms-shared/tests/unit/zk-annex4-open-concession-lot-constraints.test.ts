import { describe, expect, it } from "vitest";

import { zkAnnex4OpenConcessionLotV1 } from "../../application/providers/bg/definitions/generated/zk-annex4-open-concession-lot.v1.generated";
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
        formKey: zkAnnex4OpenConcessionLotV1.formKey,
        providerVersion: zkAnnex4OpenConcessionLotV1.version,
        values: Object.fromEntries(
            Object.entries(values).map(([nodeId, value]) => [
                answerKey(nodeId),
                value,
            ]),
        ) as Record<PublicationFormAnswerKey, PublicationFormAnswerValue>,
        repeatableInstances,
    };
}

function evaluate(
    values: Record<string, PublicationFormAnswerValue>,
    repeatableInstances: Record<string, number> = {},
) {
    return evaluatePublicationFormRules(
        zkAnnex4OpenConcessionLotV1.schema,
        answersWith(values, repeatableInstances),
        checkedAt,
    ).issues;
}

function ruleIds(values: Record<string, PublicationFormAnswerValue>) {
    return evaluate(values).map((issue) => issue.ruleId);
}

function requiredNodeKeys(values: Record<string, PublicationFormAnswerValue>) {
    return evaluate(values)
        .filter((issue) => issue.ruleId === "constraint.required")
        .map((issue) => issue.nodeKey);
}

describe("evaluatePublicationFormRules for the Приложение № 4 Формуляр", () => {
    describe("success", () => {
        it("raises exceptionGroundRequired while no ground is chosen", () => {
            // Act
            const raised = ruleIds({});

            // Assert
            expect(raised).toContain("exceptionGroundRequired");
        });

        it.each([
            "exceptionSection1Item1",
            "exceptionSection1Item2",
            "exceptionSection1Item3",
            "exceptionDefenceSecurity",
            "exceptionServices",
            "exceptionLottery",
            "exceptionElectronicCommunications",
            "exceptionControlledEntity",
            "exceptionPublicAuthoritiesCooperation",
        ])("clears exceptionGroundRequired once %s is chosen", (ground) => {
            // Act
            const raised = ruleIds({ [ground]: "true" });

            // Assert
            expect(raised).not.toContain("exceptionGroundRequired");
        });

        it.each([
            {
                ground: "exceptionControlledEntity",
                ruleId: "controlledEntityConditionsConfirmed",
                conditions: [
                    "similarControl",
                    "activityOver80Percent",
                    "noDirectPrivateCapital",
                ],
            },
            {
                ground: "exceptionPublicAuthoritiesCooperation",
                ruleId: "publicAuthoritiesCooperationConditionsConfirmed",
                conditions: [
                    "publicAuthoritiesCooperation",
                    "publicInterestOnly",
                    "marketActivityBelow20Percent",
                ],
            },
        ])(
            "requires all three cumulative conditions of $ground",
            ({ ground, ruleId, conditions }) => {
                // Act
                const twoOfThree = ruleIds({
                    [ground]: "true",
                    [conditions[0] as string]: "true",
                    [conditions[1] as string]: "true",
                });
                const allThree = ruleIds({
                    [ground]: "true",
                    ...Object.fromEntries(conditions.map((id) => [id, "true"])),
                });
                const groundUnchecked = ruleIds({
                    [conditions[0] as string]: "true",
                });

                // Assert
                expect(twoOfThree).toContain(ruleId);
                expect(allThree).not.toContain(ruleId);
                expect(groundUnchecked).not.toContain(ruleId);
            },
        );

        it.each([
            ["exceptionSection1Item3", "exceptionSection1Item3Grounds"],
            ["exceptionDefenceSecurity", "defenceSecurityGrounds"],
            ["exceptionServices", "exceptionServiceTypes"],
        ])(
            "requires the sub-grounds of %s exactly while it is chosen",
            (ground, subGrounds) => {
                // Act
                const chosen = requiredNodeKeys({ [ground]: "true" });
                const unchosen = requiredNodeKeys({ [ground]: "false" });

                // Assert
                expect(chosen).toContain(`${subGrounds}#0`);
                expect(unchosen).not.toContain(`${subGrounds}#0`);
            },
        );

        it("requires the type of legal service only when legal services are among the categories", () => {
            // Act
            const withLegal = requiredNodeKeys({
                exceptionServices: "true",
                exceptionServiceTypes: ["loans", "legalServices"],
            });
            const withoutLegal = requiredNodeKeys({
                exceptionServices: "true",
                exceptionServiceTypes: ["loans"],
            });

            // Assert
            expect(withLegal).toContain("legalServiceTypes#0");
            expect(withoutLegal).not.toContain("legalServiceTypes#0");
        });

        it("asks whether a TED notice is required only above the threshold", () => {
            // Act
            const above = requiredNodeKeys({
                concessionThresholdType: "aboveEuThreshold",
            });
            const below = requiredNodeKeys({
                concessionThresholdType: "belowEuThreshold",
            });

            // Assert
            expect(above).toContain("tedAwardNoticeRequired#0");
            expect(below).not.toContain("tedAwardNoticeRequired#0");
        });

        it("requires the territory description for a works concession only", () => {
            // Act
            const works = requiredNodeKeys({ concessionType: "construction" });
            const services = requiredNodeKeys({ concessionType: "services" });

            // Assert
            expect(works).toContain("concessionTerritoryDescription#0");
            expect(services).not.toContain("concessionTerritoryDescription#0");
        });

        it.each([
            ["hasAccessories", "yes", "accessoriesDescription"],
            ["usesSubcontractors", "yes", "subcontractedSharePercent"],
            ["extensionType", "totalTermDefined", "allowedExtensionsMonths"],
        ])(
            "requires a follow-up of %s exactly when it is %s",
            (gate, value, followUp) => {
                // Act
                const opened = requiredNodeKeys({ [gate]: value });
                const closed = requiredNodeKeys({});

                // Assert
                expect(opened).toContain(`${followUp}#0`);
                expect(closed).not.toContain(`${followUp}#0`);
            },
        );

        it.each([
            ["usesSubcontractors", "subcontractedActivitiesRequired"],
            ["usesThirdPartyResources", "thirdPartiesRequired"],
        ])(
            "requires at least one row exactly when %s is yes",
            (gate, ruleId) => {
                // Act
                const yes = ruleIds({ [gate]: "yes" });
                const no = ruleIds({ [gate]: "no" });
                const unanswered = ruleIds({});

                // Assert
                expect(yes).toContain(ruleId);
                expect(no).not.toContain(ruleId);
                expect(unanswered).not.toContain(ruleId);
            },
        );

        it("offers the not-entered-into-force attestation exactly while the entry-into-force date is absent", () => {
            // Act
            const dateAbsent = requiredNodeKeys({});
            const datePresent = requiredNodeKeys({
                contractEffectiveDate: "2026-04-01",
            });

            // Assert
            expect(dateAbsent).toContain("contractNotEnteredIntoForce#0");
            expect(datePresent).not.toContain("contractNotEnteredIntoForce#0");
        });
    });
});

describe("evaluatePublicationFormRules for the Приложение № 4 Формуляр's legacy subjects", () => {
    function subjectIssueRuleIds(
        values: Record<string, PublicationFormAnswerValue>,
    ): readonly string[] {
        return evaluate(values)
            .filter((issue) => issue.nodeKey === answerKey("concessionType"))
            .map((issue) => issue.ruleId);
    }

    describe("success", () => {
        it("rejects a legacy subject for a concession that is not migrated", () => {
            // Act
            const raised = subjectIssueRuleIds({
                concessionIsMigrated: "no",
                concessionType: "legacyServicesZk2006",
            });

            // Assert
            expect(raised).toEqual(["constraint.option"]);
        });

        it("accepts a legacy subject for a migrated concession", () => {
            // Act
            const raised = subjectIssueRuleIds({
                concessionIsMigrated: "yes",
                concessionType: "legacyServicesZk2006",
            });

            // Assert
            expect(raised).toEqual([]);
        });
    });
});
