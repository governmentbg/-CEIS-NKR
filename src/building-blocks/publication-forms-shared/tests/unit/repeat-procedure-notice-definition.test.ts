import { describe, expect, it } from "vitest";

import { repeatProcedureNoticeV1 } from "../../application/providers/bg/definitions/generated/repeat-procedure-notice.v1.generated";
import { getBgFormDefinition } from "../../application/providers/bg/definitions/registry";
import {
    answerKey,
    BgPublicationFormKey,
    evaluatePublicationFormRules,
    type PublicationFormAnswerKey,
    type PublicationFormAnswers,
    type PublicationFormAnswerValue,
    type PublicationFormRepeatableBinding,
    selectVisibleRootSections,
} from "../../domain";

const checkedAt = "2026-10-27T09:00:00.000Z";

function answersWith(
    values: Record<string, PublicationFormAnswerValue>,
): PublicationFormAnswers {
    return {
        formKey: repeatProcedureNoticeV1.formKey,
        providerVersion: repeatProcedureNoticeV1.version,
        values: Object.fromEntries(
            Object.entries(values).map(([nodeId, value]) => [
                answerKey(nodeId),
                value,
            ]),
        ) as Record<PublicationFormAnswerKey, PublicationFormAnswerValue>,
        repeatableInstances: {},
    };
}

function evaluate(values: Record<string, PublicationFormAnswerValue>) {
    return evaluatePublicationFormRules(
        repeatProcedureNoticeV1.schema,
        answersWith(values),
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

function repeatableBinding(nodeId: string): PublicationFormRepeatableBinding {
    const binding = repeatProcedureNoticeV1.bindings.find(
        (candidate) => "sectionId" in candidate && candidate.nodeId === nodeId,
    );

    if (!binding || !("sectionId" in binding)) {
        throw new Error(`No repeatable binding for ${nodeId}.`);
    }

    return binding;
}

const separateAddressNodeIds = [
    "appeals.informationOffice.address.settlement",
    "appeals.informationOffice.address.nutsCode",
    "appeals.informationOffice.address.postalCode",
    "appeals.informationOffice.address.streetAddress",
    "appeals.informationOffice.email",
    "appeals.informationOffice.phone",
];

describe("the repeat procedure notice definition", () => {
    describe("success", () => {
        it("is registered under its form key", () => {
            // Act
            const definition = getBgFormDefinition(
                BgPublicationFormKey.RepeatProcedureNotice,
                "v1",
            );

            // Assert
            expect(definition).toBe(repeatProcedureNoticeV1);
            expect(
                repeatProcedureNoticeV1.schema.sections.map(
                    (section) => section.id,
                ),
            ).toEqual(["1", "2", "3", "4", "5", "6", "7", "change"]);
        });

        it("binds the grantor's name to the repeat procedure's concedent name", () => {
            // Act
            const binding = repeatProcedureNoticeV1.bindings.find(
                (candidate) =>
                    "nodeKey" in candidate &&
                    candidate.nodeKey === answerKey("grantor.name"),
            );

            // Assert
            expect(binding).toMatchObject({
                sourceId: "procedure.concedentName",
            });
            expect(
                repeatProcedureNoticeV1.schema.nodes["grantor.name"]?.readOnly,
            ).toBe(true);
        });

        it.each([
            "repeatProcedure.noticeChanges.previousText",
            "repeatProcedure.documentationChanges.previousText",
            "previousProcedure.corrections.publicationNumber",
            "previousProcedure.corrections.publicationDate",
        ])(
            "keeps %s aligned with its group's rows when the register holds it blank",
            (nodeId) => {
                // Act
                const binding = repeatableBinding(nodeId);

                // Assert
                expect(binding.omitWhenEmpty).toBe(true);
            },
        );

        it.each([
            "repeatProcedure.noticeChanges.location",
            "repeatProcedure.documentationChanges.location",
            "previousProcedure.corrections.publicationSource",
        ])("sizes its group from %s", (nodeId) => {
            // Act
            const binding = repeatableBinding(nodeId);

            // Assert
            expect(binding.omitWhenEmpty).toBeUndefined();
        });
    });
});

describe("evaluatePublicationFormRules for the repeat procedure notice", () => {
    describe("success", () => {
        it("raises previousNoticePublicationNumberRequired while the initial notice has no number", () => {
            // Act
            const raised = ruleIds({
                "previousProcedure.initialNotice.publicationSource":
                    "STATE_GAZETTE",
            });

            // Assert
            expect(raised).toContain("previousNoticePublicationNumberRequired");
        });

        it("accepts an initial notice cited by its number alone, as a migrated source is", () => {
            // Arrange
            const values = {
                "previousProcedure.initialNotice.publicationSource": "OJ_EU",
                "previousProcedure.initialNotice.publicationNumber":
                    "2018/S 123-456789",
            };

            // Act
            const issues = evaluate(values);

            // Assert
            expect(issues.map((issue) => issue.ruleId)).not.toContain(
                "previousNoticePublicationNumberRequired",
            );
            expect(issues.map((issue) => issue.nodeKey)).not.toContain(
                answerKey("previousProcedure.initialNotice.publicationDate"),
            );
        });

        it("raises submissionDeadlineInFuture for a deadline that has passed", () => {
            // Act
            const raised = ruleIds({
                "repeatProcedure.submissionDeadlineDate": "2026-10-20",
            });

            // Assert
            expect(raised).toContain("submissionDeadlineInFuture");
        });

        it("clears submissionDeadlineInFuture for a corrigendum restating a deadline that has passed", () => {
            // Act
            const raised = ruleIds({
                "repeatProcedure.submissionDeadlineDate": "2026-10-20",
                "change.correctedNoticeVersionIdentifier":
                    "11111111-1111-4111-8111-111111111111-01",
            });

            // Assert
            expect(raised).not.toContain("submissionDeadlineInFuture");
        });

        it("clears submissionDeadlineInFuture for a deadline still ahead", () => {
            // Act
            const raised = ruleIds({
                "repeatProcedure.submissionDeadlineDate": "2026-12-01",
            });

            // Assert
            expect(raised).not.toContain("submissionDeadlineInFuture");
        });

        it("hides Sections V and VI under the terminated procedure's conditions", () => {
            // Act
            const visibleSectionIds = selectVisibleRootSections(
                repeatProcedureNoticeV1.schema,
                answersWith({
                    "repeatProcedure.conditionsMode": "SAME_CONDITIONS",
                }),
            ).map((section) => section.id);

            // Assert
            expect(visibleSectionIds).toEqual(["1", "2", "3", "4", "7"]);
        });

        it("shows Sections V and VI under approved non-substantial changes", () => {
            // Act
            const visibleSectionIds = selectVisibleRootSections(
                repeatProcedureNoticeV1.schema,
                answersWith({
                    "repeatProcedure.conditionsMode": "NON_SUBSTANTIAL_CHANGES",
                }),
            ).map((section) => section.id);

            // Assert
            expect(visibleSectionIds).toEqual([
                "1",
                "2",
                "3",
                "4",
                "5",
                "6",
                "7",
            ]);
        });

        it("requires the separate appeals office address only when that option is chosen", () => {
            // Arrange
            const expectedKeys = separateAddressNodeIds.map((nodeId) =>
                answerKey(nodeId),
            );

            // Act
            const separateAddress = requiredNodeKeys({
                "appeals.informationOffice.source": "separateAddress",
            });
            const grantorAddress = requiredNodeKeys({
                "appeals.informationOffice.source": "grantorAddress",
            });

            // Assert
            expect(separateAddress).toEqual(
                expect.arrayContaining(expectedKeys),
            );
            for (const key of expectedKeys) {
                expect(grantorAddress).not.toContain(key);
            }
        });
    });
});
