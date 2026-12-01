import { describe, expect, it } from "vitest";

import type { PublicationFormAnswers } from "../../domain/publication-form-answers";
import {
    collectPredicateFieldIds,
    createVisibilityContext,
    evaluateVisibilityPredicate,
    isOptionVisible,
    type VisibilityPredicate,
} from "../../domain/publication-form-visibility";
import { TedPublicationFormKey } from "../../domain/ted-form-keys";

const answers: PublicationFormAnswers = {
    formKey: TedPublicationFormKey.ConcessionNotice,
    providerVersion: "1.14.0",
    repeatableInstances: {},
    values: {
        "BT-761-Lot#0.0": "true",
        "BT-771-Lot#0.0": "late-some",
        "BT-58-Lot#0.0": "3",
        "OPT-200-Organization-Company#0.0": "ORG-0001",
        "OPT-200-Organization-Company#0.1": "ORG-0002",
        "OPT-300-Procedure-Buyer#0": "ORG-0001",
        "BT-137-Lot#0.0": "LOT-0001",
        "BT-137-Lot#0.1": "LOT-0002",
        "BT-105-Procedure#0": "open",
    },
};

const context = createVisibilityContext(answers);
const lotInstance = "0.0";

// The SDK hides OPT-060-Lot and prefills it with "performance"; the preset
// must satisfy the gates that reference it exactly as the TED editor does.
const performancePreset = { "OPT-060-Lot": "performance" } as const;

// The two operators below are only ever authored in Bulgarian definitions — no
// EFX condition emits them — so they are exercised against plain field ids.
function bgAnswers(
    values: PublicationFormAnswers["values"],
): PublicationFormAnswers {
    return {
        formKey: "bg:bgp001",
        providerVersion: "v1",
        repeatableInstances: {},
        values,
    };
}

const deadlineAtLeast25Days: VisibilityPredicate = {
    op: "compareFields",
    valueKind: "date",
    left: { field: { id: "submissionDeadline.date", absolute: false } },
    cmp: ">=",
    right: {
        field: { id: "stateGazetteSubmissionDate", absolute: false },
        offset: 25,
    },
};

const deadlineInFuture: VisibilityPredicate = {
    op: "compareFields",
    valueKind: "date",
    left: { field: { id: "submissionDeadline.date", absolute: false } },
    cmp: ">",
    right: { today: true },
};

const weightsTotalOneHundred: VisibilityPredicate = {
    op: "compare",
    term: {
        fn: "sum",
        field: { id: "awardCriteria.relativeWeight", absolute: true },
    },
    cmp: "==",
    value: 100,
};

describe("collectPredicateFieldIds", () => {
    describe("success", () => {
        it("collects the field read by a negated predicate", () => {
            // Arrange
            const predicate: VisibilityPredicate = {
                op: "not",
                operand: {
                    op: "present",
                    field: { id: "BT-105-Procedure", absolute: true },
                },
            };
            const into = new Set<string>();

            // Act
            collectPredicateFieldIds(predicate, into);

            // Assert
            expect([...into]).toEqual(["BT-105-Procedure"]);
        });

        it("collects both fields of an inField predicate", () => {
            // Arrange
            const predicate: VisibilityPredicate = {
                op: "inField",
                field: { id: "OPT-300-Procedure-Buyer", absolute: true },
                other: { id: "OPT-200-Organization-Company", absolute: true },
            };
            const into = new Set<string>();

            // Act
            collectPredicateFieldIds(predicate, into);

            // Assert
            expect([...into]).toEqual([
                "OPT-300-Procedure-Buyer",
                "OPT-200-Organization-Company",
            ]);
        });

        it("collects both fields of a notInField predicate", () => {
            // Arrange
            const predicate: VisibilityPredicate = {
                op: "notInField",
                field: { id: "OPT-300-Procedure-Buyer", absolute: true },
                other: { id: "OPT-200-Organization-Company", absolute: true },
            };
            const into = new Set<string>();

            // Act
            collectPredicateFieldIds(predicate, into);

            // Assert
            expect([...into]).toEqual([
                "OPT-300-Procedure-Buyer",
                "OPT-200-Organization-Company",
            ]);
        });

        it("collects only the field operand of a comparison against today", () => {
            // Arrange
            const predicate: VisibilityPredicate = {
                op: "compareFields",
                valueKind: "date",
                left: {
                    field: { id: "submissionDeadline.date", absolute: false },
                },
                cmp: ">",
                right: { today: true },
            };
            const into = new Set<string>();

            // Act
            collectPredicateFieldIds(predicate, into);

            // Assert
            expect([...into]).toEqual(["submissionDeadline.date"]);
        });

        it("throws for a predicate operator the collector does not know", () => {
            // Arrange
            const predicate = { op: "unknownOperator" } as never;
            const into = new Set<string>();

            // Act
            const collect = () => collectPredicateFieldIds(predicate, into);

            // Assert
            expect(collect).toThrow("Unsupported visibility predicate");
        });
    });
});

describe("evaluateVisibilityPredicate", () => {
    describe("success", () => {
        it("returns true for a not-equal comparison of a value that differs", () => {
            // Arrange
            const predicate: VisibilityPredicate = {
                op: "compare",
                term: {
                    fn: "value",
                    field: { id: "BT-58-Lot", absolute: false },
                },
                cmp: "!=",
                value: 4,
            };

            // Act
            const satisfied = evaluateVisibilityPredicate(
                predicate,
                context,
                lotInstance,
            );

            // Assert
            expect(satisfied).toBe(true);
        });

        it("returns true when a field's values share nothing with the other field's values", () => {
            // Arrange
            const predicate: VisibilityPredicate = {
                op: "notInField",
                field: { id: "BT-105-Procedure", absolute: true },
                other: { id: "OPT-300-Procedure-Buyer", absolute: true },
            };

            // Act
            const satisfied = evaluateVisibilityPredicate(predicate, context);

            // Assert
            expect(satisfied).toBe(true);
        });

        it("returns false for a comparison against today on a number-valued field", () => {
            // Arrange
            const predicate: VisibilityPredicate = {
                op: "compareFields",
                valueKind: "number",
                left: { field: { id: "BT-58-Lot", absolute: false } },
                cmp: ">",
                right: { today: true },
            };
            const todayContext = createVisibilityContext(
                answers,
                undefined,
                "2026-08-01",
            );

            // Act
            const satisfied = evaluateVisibilityPredicate(
                predicate,
                todayContext,
                lotInstance,
            );

            // Assert
            expect(satisfied).toBe(false);
        });

        it("reads a reference date that is not an instant by its leading calendar day", () => {
            // Arrange
            const bgContext = createVisibilityContext(
                bgAnswers({ "submissionDeadline.date#0": "2026-08-02" }),
                undefined,
                "2026-08-01 cutoff",
            );

            // Act
            const satisfied = evaluateVisibilityPredicate(
                deadlineInFuture,
                bgContext,
            );

            // Assert
            expect(satisfied).toBe(true);
        });

        it("returns false for a reference date that names no calendar day", () => {
            // Arrange
            const bgContext = createVisibilityContext(
                bgAnswers({ "submissionDeadline.date#0": "2026-08-02" }),
                undefined,
                "no calendar day here",
            );

            // Act
            const satisfied = evaluateVisibilityPredicate(
                deadlineInFuture,
                bgContext,
            );

            // Assert
            expect(satisfied).toBe(false);
        });

        it("returns true when an eq predicate matches the answered value", () => {
            // Arrange
            const predicate: VisibilityPredicate = {
                op: "eq",
                field: { id: "BT-761-Lot", absolute: false },
                value: "true",
            };

            // Act
            const visible = evaluateVisibilityPredicate(
                predicate,
                context,
                lotInstance,
            );

            // Assert
            expect(visible).toBe(true);
        });

        it("returns false for an eq predicate whose value does not match", () => {
            // Arrange
            const predicate: VisibilityPredicate = {
                op: "eq",
                field: { id: "BT-761-Lot", absolute: false },
                value: "false",
            };

            // Act
            const visible = evaluateVisibilityPredicate(
                predicate,
                context,
                lotInstance,
            );

            // Assert
            expect(visible).toBe(false);
        });

        it("returns false for present and true for absent on an unanswered field", () => {
            // Arrange
            const field = { id: "BT-999-Lot", absolute: false };

            // Act
            const present = evaluateVisibilityPredicate(
                { op: "present", field },
                context,
                lotInstance,
            );
            const absent = evaluateVisibilityPredicate(
                { op: "absent", field },
                context,
                lotInstance,
            );

            // Assert
            expect(present).toBe(false);
            expect(absent).toBe(true);
        });

        it("resolves an in predicate against the answered code", () => {
            // Arrange
            const predicate: VisibilityPredicate = {
                op: "in",
                field: { id: "BT-771-Lot", absolute: false },
                values: ["late-all", "late-some"],
            };

            // Act
            const visible = evaluateVisibilityPredicate(
                predicate,
                context,
                lotInstance,
            );

            // Assert
            expect(visible).toBe(true);
        });

        it("resolves field-to-field membership across all instances of the other field", () => {
            // Arrange
            const buyerLinkedOrg = "0.0";
            const nonBuyerOrg = "0.1";
            const predicate: VisibilityPredicate = {
                op: "inField",
                field: { id: "OPT-200-Organization-Company", absolute: false },
                other: { id: "OPT-300-Procedure-Buyer", absolute: false },
            };

            // Act
            const linked = evaluateVisibilityPredicate(
                predicate,
                context,
                buyerLinkedOrg,
            );
            const notLinked = evaluateVisibilityPredicate(
                predicate,
                context,
                nonBuyerOrg,
            );

            // Assert
            expect(linked).toBe(true);
            expect(notLinked).toBe(false);
        });

        it("counts materialized instances for a count comparison", () => {
            // Arrange
            const field = { id: "BT-137-Lot", absolute: true };

            // Act
            const belowTwo = evaluateVisibilityPredicate(
                {
                    op: "compare",
                    term: { fn: "count", field },
                    cmp: "<",
                    value: 2,
                },
                context,
                lotInstance,
            );
            const atLeastTwo = evaluateVisibilityPredicate(
                {
                    op: "compare",
                    term: { fn: "count", field },
                    cmp: ">=",
                    value: 2,
                },
                context,
                lotInstance,
            );

            // Assert
            expect(belowTwo).toBe(false);
            expect(atLeastTwo).toBe(true);
        });

        it("scopes a relative count to the current instance subtree", () => {
            // Arrange
            const scopedInstances = 1;
            const predicate: VisibilityPredicate = {
                op: "compare",
                term: {
                    fn: "count",
                    field: { id: "BT-137-Lot", absolute: false },
                },
                cmp: "==",
                value: scopedInstances,
            };

            // Act
            const matches = evaluateVisibilityPredicate(
                predicate,
                context,
                lotInstance,
            );

            // Assert
            expect(matches).toBe(true);
        });

        it("reads a field value as a number for a value comparison", () => {
            // Arrange
            const predicate: VisibilityPredicate = {
                op: "compare",
                term: {
                    fn: "value",
                    field: { id: "BT-58-Lot", absolute: false },
                },
                cmp: ">",
                value: 0,
            };

            // Act
            const visible = evaluateVisibilityPredicate(
                predicate,
                context,
                lotInstance,
            );

            // Assert
            expect(visible).toBe(true);
        });

        it("returns false for a not-equal value comparison against a missing answer", () => {
            // Arrange
            const predicate: VisibilityPredicate = {
                op: "compare",
                term: {
                    fn: "value",
                    field: { id: "BT-999-Lot", absolute: false },
                },
                cmp: "!=",
                value: 0,
            };

            // Act
            const visible = evaluateVisibilityPredicate(
                predicate,
                context,
                lotInstance,
            );

            // Assert
            expect(visible).toBe(false);
        });

        it("returns false for a value comparison against a non-numeric answer", () => {
            // Arrange
            const predicate: VisibilityPredicate = {
                op: "compare",
                term: {
                    fn: "value",
                    field: { id: "BT-771-Lot", absolute: false },
                },
                cmp: ">",
                value: 0,
            };

            // Act
            const visible = evaluateVisibilityPredicate(
                predicate,
                context,
                lotInstance,
            );

            // Assert
            expect(visible).toBe(false);
        });

        it("falls back to an ancestor instance path when the field is answered higher up", () => {
            // Arrange
            const predicate: VisibilityPredicate = {
                op: "eq",
                field: { id: "BT-105-Procedure", absolute: false },
                value: "open",
            };
            const deepInstance = "0.0";

            // Act
            const visible = evaluateVisibilityPredicate(
                predicate,
                context,
                deepInstance,
            );

            // Assert
            expect(visible).toBe(true);
        });

        // eForms gates several fields on a field the SDK lays out in a repeatable
        // child row of the same entity (BT-145-Contract on BT-3202-Contract), and
        // TED evaluates the condition as XPath, where that child element is in
        // scope. A sibling row is a different entity and stays out of scope.
        it("reads a field answered in a row below the current instance", () => {
            // Arrange
            const predicate: VisibilityPredicate = {
                op: "not",
                operand: {
                    op: "absent",
                    field: { id: "BT-3202-Contract", absolute: false },
                },
            };
            const contractContext = createVisibilityContext({
                ...answers,
                values: { "BT-3202-Contract#0.0.0": "TEN-0001" },
            });

            // Act
            const visibleAtContract = evaluateVisibilityPredicate(
                predicate,
                contractContext,
                "0.0",
            );
            const visibleAtSiblingContract = evaluateVisibilityPredicate(
                predicate,
                contractContext,
                "0.1",
            );

            // Assert
            expect(visibleAtContract).toBe(true);
            expect(visibleAtSiblingContract).toBe(false);
        });

        // The referring field's own depth wins: a row below is only read when
        // neither the instance nor its ancestry answers the field.
        it("prefers the answer at the current instance over one in a row below", () => {
            // Arrange
            const predicate: VisibilityPredicate = {
                op: "eq",
                field: { id: "BT-105-Procedure", absolute: false },
                value: "open",
            };
            const shadowedContext = createVisibilityContext({
                ...answers,
                values: {
                    "BT-105-Procedure#0.0": "neg-wo-call",
                    "BT-105-Procedure#0.0.0": "open",
                },
            });

            // Act
            const visible = evaluateVisibilityPredicate(
                predicate,
                shadowedContext,
                "0.0",
            );

            // Assert
            expect(visible).toBe(false);
        });

        it("reads an unanswered preset field as holding its preset value", () => {
            // Arrange
            const presetContext = createVisibilityContext(
                answers,
                performancePreset,
            );
            const predicate: VisibilityPredicate = {
                op: "not",
                operand: {
                    op: "absent",
                    field: { id: "OPT-060-Lot", absolute: false },
                },
            };

            // Act
            const visibleWithPreset = evaluateVisibilityPredicate(
                predicate,
                presetContext,
                lotInstance,
            );
            const visibleWithoutPreset = evaluateVisibilityPredicate(
                predicate,
                context,
                lotInstance,
            );

            // Assert
            expect(visibleWithPreset).toBe(true);
            expect(visibleWithoutPreset).toBe(false);
        });

        it("prefers an answered value over the preset fallback", () => {
            // Arrange
            const presetContext = createVisibilityContext(answers, {
                "BT-105-Procedure": "oth-single",
            });
            const predicate: VisibilityPredicate = {
                op: "eq",
                field: { id: "BT-105-Procedure", absolute: false },
                value: "open",
            };

            // Act
            const visible = evaluateVisibilityPredicate(
                predicate,
                presetContext,
                lotInstance,
            );

            // Assert
            expect(visible).toBe(true);
        });

        it("composes and/or/not over sub-predicates", () => {
            // Arrange
            const predicate: VisibilityPredicate = {
                op: "and",
                operands: [
                    {
                        op: "eq",
                        field: { id: "BT-761-Lot", absolute: false },
                        value: "true",
                    },
                    {
                        op: "not",
                        operand: {
                            op: "absent",
                            field: { id: "BT-771-Lot", absolute: false },
                        },
                    },
                ],
            };

            // Act
            const visible = evaluateVisibilityPredicate(
                predicate,
                context,
                lotInstance,
            );

            // Assert
            expect(visible).toBe(true);
        });

        it("returns true when the deadline clears the offset field-to-field comparison", () => {
            // Arrange
            const bgContext = createVisibilityContext(
                bgAnswers({
                    "stateGazetteSubmissionDate#0": "2026-07-01",
                    "submissionDeadline.date#0": "2026-08-01",
                }),
            );

            // Act
            const satisfied = evaluateVisibilityPredicate(
                deadlineAtLeast25Days,
                bgContext,
            );

            // Assert
            expect(satisfied).toBe(true);
        });

        it("returns true on the exact 25-day boundary", () => {
            // Arrange
            const bgContext = createVisibilityContext(
                bgAnswers({
                    "stateGazetteSubmissionDate#0": "2026-07-01",
                    "submissionDeadline.date#0": "2026-07-26",
                }),
            );

            // Act
            const satisfied = evaluateVisibilityPredicate(
                deadlineAtLeast25Days,
                bgContext,
            );

            // Assert
            expect(satisfied).toBe(true);
        });

        it("returns false one day inside the 25-day minimum", () => {
            // Arrange
            const bgContext = createVisibilityContext(
                bgAnswers({
                    "stateGazetteSubmissionDate#0": "2026-07-01",
                    "submissionDeadline.date#0": "2026-07-25",
                }),
            );

            // Act
            const satisfied = evaluateVisibilityPredicate(
                deadlineAtLeast25Days,
                bgContext,
            );

            // Assert
            expect(satisfied).toBe(false);
        });

        it("returns true when the deadline is later than the reference day", () => {
            // Arrange
            const bgContext = createVisibilityContext(
                bgAnswers({ "submissionDeadline.date#0": "2026-08-01" }),
                undefined,
                "2026-07-31T09:00:00.000Z",
            );

            // Act
            const satisfied = evaluateVisibilityPredicate(
                deadlineInFuture,
                bgContext,
            );

            // Assert
            expect(satisfied).toBe(true);
        });

        it("returns false when the deadline falls on the reference day itself", () => {
            // Arrange
            const bgContext = createVisibilityContext(
                bgAnswers({ "submissionDeadline.date#0": "2026-07-31" }),
                undefined,
                "2026-07-31T09:00:00.000Z",
            );

            // Act
            const satisfied = evaluateVisibilityPredicate(
                deadlineInFuture,
                bgContext,
            );

            // Assert
            expect(satisfied).toBe(false);
        });

        it("returns false when the deadline is before the reference day", () => {
            // Arrange
            const bgContext = createVisibilityContext(
                bgAnswers({ "submissionDeadline.date#0": "2026-07-30" }),
                undefined,
                "2026-07-31T09:00:00.000Z",
            );

            // Act
            const satisfied = evaluateVisibilityPredicate(
                deadlineInFuture,
                bgContext,
            );

            // Assert
            expect(satisfied).toBe(false);
        });

        // The reference date is an instant, and the day it falls on is read in
        // Bulgarian time: at half past midnight in Sofia the deadline of that
        // same day is no longer in the future, though the instant is still the
        // previous day in UTC.
        it("reads the reference day in Bulgarian time past local midnight in summer time", () => {
            // Arrange
            const bgContext = createVisibilityContext(
                bgAnswers({ "submissionDeadline.date#0": "2026-08-01" }),
                undefined,
                "2026-07-31T21:30:00.000Z",
            );

            // Act
            const satisfied = evaluateVisibilityPredicate(
                deadlineInFuture,
                bgContext,
            );

            // Assert
            expect(satisfied).toBe(false);
        });

        // Bulgarian summer time starts at 01:00 UTC on 29 March 2026, so half
        // past midnight in Sofia is 22:30 UTC the evening before the switch and
        // 21:30 UTC the evening after it: the zone offset in force at the
        // instant decides the day, not a fixed one.
        it("reads the reference day in Bulgarian time past local midnight before the summer-time switch", () => {
            // Arrange
            const bgContext = createVisibilityContext(
                bgAnswers({ "submissionDeadline.date#0": "2026-03-29" }),
                undefined,
                "2026-03-28T22:30:00.000Z",
            );

            // Act
            const satisfied = evaluateVisibilityPredicate(
                deadlineInFuture,
                bgContext,
            );

            // Assert
            expect(satisfied).toBe(false);
        });

        it("reads the reference day in Bulgarian time past local midnight after the summer-time switch", () => {
            // Arrange
            const bgContext = createVisibilityContext(
                bgAnswers({ "submissionDeadline.date#0": "2026-03-30" }),
                undefined,
                "2026-03-29T21:30:00.000Z",
            );

            // Act
            const satisfied = evaluateVisibilityPredicate(
                deadlineInFuture,
                bgContext,
            );

            // Assert
            expect(satisfied).toBe(false);
        });

        it("returns false for a reference-day comparison when the caller supplied no reference date", () => {
            // Arrange
            const bgContext = createVisibilityContext(
                bgAnswers({ "submissionDeadline.date#0": "2099-01-01" }),
            );

            // Act
            const satisfied = evaluateVisibilityPredicate(
                deadlineInFuture,
                bgContext,
            );

            // Assert
            expect(satisfied).toBe(false);
        });

        it("counts calendar days across a month boundary for the offset comparison", () => {
            // Arrange
            const bgContext = createVisibilityContext(
                bgAnswers({
                    "stateGazetteSubmissionDate#0": "2026-02-10",
                    "submissionDeadline.date#0": "2026-03-07",
                }),
            );

            // Act
            const satisfied = evaluateVisibilityPredicate(
                deadlineAtLeast25Days,
                bgContext,
            );

            // Assert
            expect(satisfied).toBe(true);
        });

        it("returns false when the compared deadline field is unanswered", () => {
            // Arrange
            const bgContext = createVisibilityContext(
                bgAnswers({ "stateGazetteSubmissionDate#0": "2026-07-01" }),
            );

            // Act
            const satisfied = evaluateVisibilityPredicate(
                deadlineAtLeast25Days,
                bgContext,
            );

            // Assert
            expect(satisfied).toBe(false);
        });

        it("returns false when the compared gazette field is unanswered", () => {
            // Arrange
            const bgContext = createVisibilityContext(
                bgAnswers({ "submissionDeadline.date#0": "2026-08-01" }),
            );

            // Act
            const satisfied = evaluateVisibilityPredicate(
                deadlineAtLeast25Days,
                bgContext,
            );

            // Assert
            expect(satisfied).toBe(false);
        });

        it("returns false for a field-to-field comparison against an unparseable date", () => {
            // Arrange
            const bgContext = createVisibilityContext(
                bgAnswers({
                    "stateGazetteSubmissionDate#0": "2026-13-01",
                    "submissionDeadline.date#0": "2026-08-01",
                }),
            );

            // Act
            const satisfied = evaluateVisibilityPredicate(
                deadlineAtLeast25Days,
                bgContext,
            );

            // Assert
            expect(satisfied).toBe(false);
        });

        it("totals a single repeatable row for a sum comparison", () => {
            // Arrange
            const bgContext = createVisibilityContext(
                bgAnswers({ "awardCriteria.relativeWeight#0.0": "100" }),
            );

            // Act
            const satisfied = evaluateVisibilityPredicate(
                weightsTotalOneHundred,
                bgContext,
            );

            // Assert
            expect(satisfied).toBe(true);
        });

        it("totals several repeatable rows for a sum comparison", () => {
            // Arrange
            const bgContext = createVisibilityContext(
                bgAnswers({
                    "awardCriteria.relativeWeight#0.0": "40",
                    "awardCriteria.relativeWeight#0.1": "35",
                    "awardCriteria.relativeWeight#0.2": "25",
                }),
            );

            // Act
            const satisfied = evaluateVisibilityPredicate(
                weightsTotalOneHundred,
                bgContext,
            );

            // Assert
            expect(satisfied).toBe(true);
        });

        it("returns false when the summed rows fall short of the total", () => {
            // Arrange
            const bgContext = createVisibilityContext(
                bgAnswers({
                    "awardCriteria.relativeWeight#0.0": "40",
                    "awardCriteria.relativeWeight#0.1": "35",
                }),
            );

            // Act
            const satisfied = evaluateVisibilityPredicate(
                weightsTotalOneHundred,
                bgContext,
            );

            // Assert
            expect(satisfied).toBe(false);
        });

        it("sums an unanswered repeatable group to zero", () => {
            // Arrange
            const bgContext = createVisibilityContext(bgAnswers({}));

            // Act
            const empty = evaluateVisibilityPredicate(
                {
                    op: "compare",
                    term: {
                        fn: "sum",
                        field: {
                            id: "awardCriteria.relativeWeight",
                            absolute: true,
                        },
                    },
                    cmp: "==",
                    value: 0,
                },
                bgContext,
            );

            // Assert
            expect(empty).toBe(true);
        });

        it("returns false for a sum comparison when a row holds a non-numeric weight", () => {
            // Arrange
            const bgContext = createVisibilityContext(
                bgAnswers({
                    "awardCriteria.relativeWeight#0.0": "60",
                    "awardCriteria.relativeWeight#0.1": "forty",
                }),
            );

            // Act
            const satisfied = evaluateVisibilityPredicate(
                weightsTotalOneHundred,
                bgContext,
            );

            // Assert
            expect(satisfied).toBe(false);
        });

        it("scopes a relative sum to the current instance subtree", () => {
            // Arrange
            const bgContext = createVisibilityContext(
                bgAnswers({
                    "performanceGuarantees.items.amount#0.0.0": "10",
                    "performanceGuarantees.items.amount#0.0.1": "15",
                    "performanceGuarantees.items.amount#0.1.0": "999",
                }),
            );

            // Act
            const satisfied = evaluateVisibilityPredicate(
                {
                    op: "compare",
                    term: {
                        fn: "sum",
                        field: {
                            id: "performanceGuarantees.items.amount",
                            absolute: false,
                        },
                    },
                    cmp: "==",
                    value: 25,
                },
                bgContext,
                "0.0",
            );

            // Assert
            expect(satisfied).toBe(true);
        });
    });
});

describe("isOptionVisible", () => {
    describe("success", () => {
        it("returns true for an option without a predicate", () => {
            // Arrange
            const option = {};

            // Act
            const visible = isOptionVisible(option, context);

            // Assert
            expect(visible).toBe(true);
        });

        it("returns false for a print-only option", () => {
            // Arrange
            const option = { printOnly: true };

            // Act
            const visible = isOptionVisible(option, context);

            // Assert
            expect(visible).toBe(false);
        });

        it("returns false for a print-only option whose predicate holds", () => {
            // Arrange
            const visibleWhen: VisibilityPredicate = {
                op: "eq",
                field: { id: "BT-105-Procedure", absolute: true },
                value: "open",
            };
            const option = { printOnly: true, visibleWhen };

            // Act
            const visible = isOptionVisible(option, context);

            // Assert
            expect(visible).toBe(false);
        });
    });
});
