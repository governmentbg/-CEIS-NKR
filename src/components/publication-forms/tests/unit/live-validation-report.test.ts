import { describe, expect, it } from "vitest";
import { validation } from "@/building-blocks/domain/validation";
import {
    answerKey,
    BgPublicationFormKey,
    type PublicationFormAnswers,
    type PublicationFormSchema,
    type PublicationFormValidationReport,
} from "@/building-blocks/publication-forms-shared/domain";
import { mergeLiveValidationReport } from "../../live-validation-report";

const providerVersion = "v1";
const requiredNodeId = "otherRelevantInformation";
const anotherRequiredNodeId = "stateGazetteSubmissionDate";
const checkedAt = "2026-01-01T00:00:00.000Z";

function schema(): PublicationFormSchema {
    return {
        formKey: BgPublicationFormKey.ProcedureOpeningNotice,
        providerVersion,
        sections: [
            {
                id: "1",
                label: "Section",
                repeatable: false,
                children: [
                    { kind: "node", nodeId: requiredNodeId },
                    { kind: "node", nodeId: anotherRequiredNodeId },
                ],
            },
        ],
        nodes: {
            [requiredNodeId]: {
                id: requiredNodeId,
                fieldType: "text",
                label: "Other information",
                repeatable: false,
                readOnly: false,
                constraints: { required: true },
            },
            [anotherRequiredNodeId]: {
                id: anotherRequiredNodeId,
                fieldType: "date",
                label: "State gazette date",
                repeatable: false,
                readOnly: false,
                constraints: { required: true },
            },
        },
    };
}

function answersWith(
    values: PublicationFormAnswers["values"],
): PublicationFormAnswers {
    return {
        formKey: BgPublicationFormKey.ProcedureOpeningNotice,
        providerVersion,
        repeatableInstances: {},
        values,
    };
}

function serverReport(
    nodeIds: readonly string[],
): PublicationFormValidationReport {
    return {
        passed: nodeIds.length === 0,
        issues: nodeIds.map((nodeId) => ({
            severity: "error" as const,
            nodeKey: answerKey(nodeId),
            ruleId: "constraint.required",
            rawMessage: `"${nodeId}" is required.`,
            messageKey: validation.keywords.required,
        })),
        checkedAt,
    };
}

// An issue from the provider's own validator carries no message keyword, so no
// client-side evaluation can reproduce or clear it.
const providerOnlyReport: PublicationFormValidationReport = {
    passed: false,
    issues: [
        {
            severity: "error",
            nodeKey: answerKey(requiredNodeId),
            ruleId: "BR-BT-00001-0100",
            rawMessage: "The provider refused this value.",
        },
    ],
    checkedAt,
};

describe("mergeLiveValidationReport", () => {
    describe("success", () => {
        it("drops the issue of a field that has since been answered", () => {
            // Arrange
            const answers = answersWith({
                [answerKey(requiredNodeId)]: "Some information",
            });

            // Act
            const merged = mergeLiveValidationReport(
                schema(),
                answers,
                serverReport([requiredNodeId]),
            );

            // Assert
            expect(merged.issues).toEqual([]);
            expect(merged.passed).toBe(true);
        });

        it("keeps the issue of a field that is still unanswered", () => {
            // Arrange
            const answers = answersWith({
                [answerKey(requiredNodeId)]: "Some information",
            });

            // Act
            const merged = mergeLiveValidationReport(
                schema(),
                answers,
                serverReport([requiredNodeId, anotherRequiredNodeId]),
            );

            // Assert
            expect(merged.issues.map((issue) => issue.nodeKey)).toEqual([
                answerKey(anotherRequiredNodeId),
            ]);
            expect(merged.passed).toBe(false);
        });

        it("raises no issue the server did not report, even for a newly emptied field", () => {
            // Arrange
            const answers = answersWith({});

            // Act
            const merged = mergeLiveValidationReport(
                schema(),
                answers,
                serverReport([requiredNodeId]),
            );

            // Assert
            expect(merged.issues.map((issue) => issue.nodeKey)).toEqual([
                answerKey(requiredNodeId),
            ]);
        });

        it("keeps an issue only the provider's own validator can produce", () => {
            // Arrange
            const answers = answersWith({
                [answerKey(requiredNodeId)]: "Some information",
                [answerKey(anotherRequiredNodeId)]: "2026-02-01",
            });

            // Act
            const merged = mergeLiveValidationReport(
                schema(),
                answers,
                providerOnlyReport,
            );

            // Assert
            expect(merged.issues.map((issue) => issue.ruleId)).toEqual([
                "BR-BT-00001-0100",
            ]);
            expect(merged.passed).toBe(false);
        });

        it("drops a form-level issue without a node that the client rules no longer report", () => {
            // Arrange
            const answers = answersWith({});
            const formLevelReport: PublicationFormValidationReport = {
                passed: false,
                issues: [
                    {
                        severity: "error",
                        ruleId: "constraint.form-level",
                        rawMessage: "The form is incomplete.",
                        messageKey: validation.keywords.required,
                    },
                ],
                checkedAt,
            };

            // Act
            const merged = mergeLiveValidationReport(
                schema(),
                answers,
                formLevelReport,
            );

            // Assert
            expect(merged.issues).toEqual([]);
            expect(merged.passed).toBe(true);
        });

        it("keeps a form-level issue that the client rules still report", () => {
            // Arrange
            const formLevelRuleId = "rule.form-level";
            const schemaWithFormRule = {
                ...schema(),
                rules: [
                    {
                        ruleId: formLevelRuleId,
                        mustHold: {
                            op: "absent" as const,
                            field: { id: requiredNodeId, absolute: false },
                        },
                        messageKey: validation.keywords.required,
                    },
                ],
            };
            const answers = answersWith({
                [answerKey(requiredNodeId)]: "Some information",
            });
            const formLevelReport: PublicationFormValidationReport = {
                passed: false,
                issues: [
                    {
                        severity: "error",
                        ruleId: formLevelRuleId,
                        rawMessage: "The form is incomplete.",
                        messageKey: validation.keywords.required,
                    },
                ],
                checkedAt,
            };

            // Act
            const merged = mergeLiveValidationReport(
                schemaWithFormRule,
                answers,
                formLevelReport,
            );

            // Assert
            expect(merged.issues).toEqual(formLevelReport.issues);
            expect(merged.passed).toBe(false);
        });

        it("keeps the server report's check time", () => {
            // Arrange
            const answers = answersWith({});

            // Act
            const merged = mergeLiveValidationReport(
                schema(),
                answers,
                serverReport([requiredNodeId]),
            );

            // Assert
            expect(merged.checkedAt).toBe(checkedAt);
        });
    });
});
