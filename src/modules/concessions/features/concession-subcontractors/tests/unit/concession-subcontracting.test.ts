import { describe, expect, it } from "vitest";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    ConcessionSubcontracting,
    ConcessionSubcontractingConditionsMaxLength,
    ConcessionSubcontractingSharePercentageMax,
} from "../../domain/concession-subcontracting";

const concessionId = "11111111-1111-1111-1111-111111111111";

function buildAggregate(): ConcessionSubcontracting {
    const result = ConcessionSubcontracting.create({ concessionId });
    expectSuccessResult(result);
    return result.value;
}

function buildPersistedAggregateWithActivity(): {
    readonly aggregate: ConcessionSubcontracting;
    readonly activityId: string;
} {
    const id = "22222222-2222-2222-2222-222222222222";
    const activityId = "33333333-3333-3333-3333-333333333333";

    const aggregate = new ConcessionSubcontracting({
        id,
        concessionId,
        conditionsOnSubcontracting: null,
        participantDeclaredSubcontractorsInApplication: null,
        applicationSpecifiesNamedSubcontractors: null,
        activities: [
            {
                id: activityId,
                concessionSubcontractingId: id,
                value: "Строителство",
            },
        ],
        subcontractedSharePercentage: null,
    });

    return { aggregate, activityId };
}

describe("ConcessionSubcontracting.create", () => {
    describe("success", () => {
        it("creates an unpersisted aggregate with no activities and no share percentage", () => {
            const aggregate = buildAggregate();

            expect(aggregate.isPersisted).toBe(false);
            expect(aggregate.activities).toHaveLength(0);
            expect(aggregate.subcontractedSharePercentage).toBeNull();
        });
    });

    describe("failure", () => {
        it("rejects a malformed concessionId", () => {
            const result = ConcessionSubcontracting.create({
                concessionId: "not-a-uuid",
            });

            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["concessionId"]],
            });
        });
    });
});

describe("ConcessionSubcontracting.updateInfo", () => {
    describe("success", () => {
        it("updates the scalar fields and marks pending root changes", () => {
            const aggregate = buildAggregate();
            const conditionsOnSubcontracting = "Test conditions";
            const subcontractedSharePercentage = 33.33;

            const result = aggregate.updateInfo({
                conditionsOnSubcontracting,
                participantDeclaredSubcontractorsInApplication: true,
                applicationSpecifiesNamedSubcontractors: false,
                subcontractedSharePercentage,
                activities: [],
            });

            expectSuccessResult(result);
            expect(aggregate.conditionsOnSubcontracting).toBe(
                conditionsOnSubcontracting,
            );
            expect(
                aggregate.participantDeclaredSubcontractorsInApplication,
            ).toBe(true);
            expect(aggregate.applicationSpecifiesNamedSubcontractors).toBe(
                false,
            );
            expect(aggregate.subcontractedSharePercentage).toBe(
                subcontractedSharePercentage,
            );
            expect(aggregate.hasPendingRootChanges).toBe(true);
        });
    });

    describe("failure", () => {
        it("rejects conditions text over the max length", () => {
            const aggregate = buildAggregate();
            const tooLong = "a".repeat(
                ConcessionSubcontractingConditionsMaxLength + 1,
            );

            const result = aggregate.updateInfo({
                conditionsOnSubcontracting: tooLong,
                participantDeclaredSubcontractorsInApplication: null,
                applicationSpecifiesNamedSubcontractors: null,
                subcontractedSharePercentage: null,
                activities: [],
            });

            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["conditionsOnSubcontracting"]],
            });
            expect(aggregate.hasPendingRootChanges).toBe(false);
        });

        it("rejects a share percentage above the maximum", () => {
            // Arrange
            const aggregate = buildAggregate();
            const subcontractedSharePercentage =
                ConcessionSubcontractingSharePercentageMax + 0.01;

            // Act
            const result = aggregate.updateInfo({
                conditionsOnSubcontracting: null,
                participantDeclaredSubcontractorsInApplication: null,
                applicationSpecifiesNamedSubcontractors: null,
                subcontractedSharePercentage,
                activities: [],
            });

            // Assert
            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["subcontractedSharePercentage"]],
            });
            expect(aggregate.subcontractedSharePercentage).toBeNull();
        });

        it("rejects a negative share percentage", () => {
            // Arrange
            const aggregate = buildAggregate();
            const subcontractedSharePercentage = -1;

            // Act
            const result = aggregate.updateInfo({
                conditionsOnSubcontracting: null,
                participantDeclaredSubcontractorsInApplication: null,
                applicationSpecifiesNamedSubcontractors: null,
                subcontractedSharePercentage,
                activities: [],
            });

            // Assert
            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["subcontractedSharePercentage"]],
            });
            expect(aggregate.subcontractedSharePercentage).toBeNull();
        });

        it("rejects a share percentage with more than two decimal places", () => {
            // Arrange
            const aggregate = buildAggregate();
            const subcontractedSharePercentage = 33.333;

            // Act
            const result = aggregate.updateInfo({
                conditionsOnSubcontracting: null,
                participantDeclaredSubcontractorsInApplication: null,
                applicationSpecifiesNamedSubcontractors: null,
                subcontractedSharePercentage,
                activities: [],
            });

            // Assert
            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["subcontractedSharePercentage"]],
            });
            expect(aggregate.subcontractedSharePercentage).toBeNull();
        });
    });
});

describe("ConcessionSubcontracting.updateInfo lists", () => {
    describe("success", () => {
        it("updates submitted entries, adds new ones and removes missing ones", () => {
            // Arrange
            const { aggregate, activityId } =
                buildPersistedAggregateWithActivity();
            const updatedValue = "Проектиране";
            const addedValue = "Поддръжка";

            // Act
            const result = aggregate.updateInfo({
                conditionsOnSubcontracting: null,
                participantDeclaredSubcontractorsInApplication: null,
                applicationSpecifiesNamedSubcontractors: null,
                subcontractedSharePercentage: null,
                activities: [
                    { id: activityId, value: updatedValue },
                    { id: null, value: addedValue },
                ],
            });

            // Assert
            expectSuccessResult(result);
            expect(aggregate.activities.map((entry) => entry.value)).toEqual([
                updatedValue,
                addedValue,
            ]);
            expect(
                aggregate.updatedActivities.map((entry) => entry.id),
            ).toEqual([activityId]);
            expect(aggregate.addedActivities).toHaveLength(1);
        });

        it("tracks a persisted entry left out of the submission for deletion", () => {
            // Arrange
            const { aggregate, activityId } =
                buildPersistedAggregateWithActivity();

            // Act
            const result = aggregate.updateInfo({
                conditionsOnSubcontracting: null,
                participantDeclaredSubcontractorsInApplication: null,
                applicationSpecifiesNamedSubcontractors: null,
                subcontractedSharePercentage: null,
                activities: [],
            });

            // Assert
            expectSuccessResult(result);
            expect(aggregate.activities).toHaveLength(0);
            expect(aggregate.removedActivityIds).toEqual([activityId]);
        });
    });

    describe("failure", () => {
        it("reports every invalid row under its list and index", () => {
            // Arrange
            const aggregate = buildAggregate();

            // Act
            const result = aggregate.updateInfo({
                conditionsOnSubcontracting: null,
                participantDeclaredSubcontractorsInApplication: null,
                applicationSpecifiesNamedSubcontractors: null,
                subcontractedSharePercentage: null,
                activities: [
                    { id: null, value: "Строителство" },
                    { id: null, value: "   " },
                    { id: null, value: "" },
                ],
            });

            // Assert
            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [
                    ["activities", 1, "value"],
                    ["activities", 2, "value"],
                ],
            });
            expect(aggregate.hasPendingRootChanges).toBe(false);
        });

        it("returns not_found for an entry id the aggregate does not own", () => {
            // Arrange
            const aggregate = buildAggregate();

            // Act
            const result = aggregate.updateInfo({
                conditionsOnSubcontracting: null,
                participantDeclaredSubcontractorsInApplication: null,
                applicationSpecifiesNamedSubcontractors: null,
                subcontractedSharePercentage: null,
                activities: [
                    {
                        id: "44444444-4444-4444-4444-444444444444",
                        value: "Проектиране",
                    },
                ],
            });

            // Assert
            expectFailureResult(result, { kind: "not_found" });
        });
    });
});

describe("ConcessionSubcontracting.addActivity", () => {
    describe("success", () => {
        it("adds the activity and tracks it as added, not updated", () => {
            const aggregate = buildAggregate();
            const value = "Строителство";

            const result = aggregate.addActivity(value);

            expectSuccessResult(result);
            expect(aggregate.activities).toHaveLength(1);
            expect(aggregate.activities[0]?.value).toBe(value);
            expect(aggregate.addedActivities).toHaveLength(1);
            expect(aggregate.updatedActivities).toHaveLength(0);
        });
    });

    describe("failure", () => {
        it("rejects an empty value and adds nothing", () => {
            const aggregate = buildAggregate();

            const result = aggregate.addActivity("   ");

            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["value"]],
            });
            expect(aggregate.activities).toHaveLength(0);
        });
    });
});

describe("ConcessionSubcontracting.updateActivity", () => {
    describe("success", () => {
        it("updates the value of a just-added activity, still tracked only as added", () => {
            const aggregate = buildAggregate();
            const addResult = aggregate.addActivity("Строителство");
            expectSuccessResult(addResult);
            const activityId = aggregate.activities[0]?.id as string;
            const newValue = "Проектиране";

            const updateResult = aggregate.updateActivity(activityId, newValue);

            expectSuccessResult(updateResult);
            expect(aggregate.activities[0]?.value).toBe(newValue);
            expect(aggregate.addedActivities).toHaveLength(1);
            expect(aggregate.updatedActivities).toHaveLength(0);
        });

        it("tracks a persisted activity's edit as updated", () => {
            const { aggregate, activityId } =
                buildPersistedAggregateWithActivity();
            const newValue = "Проектиране";

            const result = aggregate.updateActivity(activityId, newValue);

            expectSuccessResult(result);
            expect(aggregate.activities[0]?.value).toBe(newValue);
            expect(aggregate.updatedActivities).toHaveLength(1);
            expect(aggregate.addedActivities).toHaveLength(0);
        });

        it("leaves a persisted activity resubmitted with the same trimmed value untracked", () => {
            // Arrange
            const { aggregate, activityId } =
                buildPersistedAggregateWithActivity();
            const unchangedValue = aggregate.activities[0]?.value as string;

            // Act
            const result = aggregate.updateActivity(
                activityId,
                ` ${unchangedValue} `,
            );

            // Assert
            expectSuccessResult(result);
            expect(aggregate.activities[0]?.value).toBe(unchangedValue);
            expect(aggregate.updatedActivities).toHaveLength(0);
        });
    });

    describe("failure", () => {
        it("rejects a blank activity value and keeps the persisted activity unchanged", () => {
            // Arrange
            const { aggregate, activityId } =
                buildPersistedAggregateWithActivity();
            const originalValue = aggregate.activities[0]?.value;

            // Act
            const result = aggregate.updateActivity(activityId, "   ");

            // Assert
            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["value"]],
            });
            expect(aggregate.activities[0]?.value).toBe(originalValue);
            expect(aggregate.updatedActivities).toHaveLength(0);
        });

        it("returns not_found for an unknown activity id", () => {
            const aggregate = buildAggregate();

            const result = aggregate.updateActivity(
                "44444444-4444-4444-4444-444444444444",
                "Проектиране",
            );

            expectFailureResult(result, { kind: "not_found" });
        });
    });
});

describe("ConcessionSubcontracting.removeActivity", () => {
    describe("success", () => {
        it("drops a just-added activity without tracking it for deletion", () => {
            const aggregate = buildAggregate();
            const addResult = aggregate.addActivity("Строителство");
            expectSuccessResult(addResult);
            const activityId = aggregate.activities[0]?.id as string;

            const result = aggregate.removeActivity(activityId);

            expectSuccessResult(result);
            expect(aggregate.activities).toHaveLength(0);
            expect(aggregate.removedActivityIds).toHaveLength(0);
        });

        it("tracks a persisted activity's removal for deletion", () => {
            const { aggregate, activityId } =
                buildPersistedAggregateWithActivity();

            const result = aggregate.removeActivity(activityId);

            expectSuccessResult(result);
            expect(aggregate.activities).toHaveLength(0);
            expect(aggregate.removedActivityIds).toEqual([activityId]);
        });
    });

    describe("failure", () => {
        it("returns not_found for an unknown activity id", () => {
            const aggregate = buildAggregate();

            const result = aggregate.removeActivity(
                "44444444-4444-4444-4444-444444444444",
            );

            expectFailureResult(result, { kind: "not_found" });
        });
    });
});

describe("ConcessionSubcontracting.markPersisted", () => {
    describe("success", () => {
        it("clears every dirty-tracking set so a second save is a no-op", () => {
            const aggregate = buildAggregate();
            expectSuccessResult(aggregate.addActivity("Строителство"));

            aggregate.markPersisted();

            expect(aggregate.isPersisted).toBe(true);
            expect(aggregate.hasPendingRootChanges).toBe(false);
            expect(aggregate.addedActivities).toHaveLength(0);
        });
    });
});
