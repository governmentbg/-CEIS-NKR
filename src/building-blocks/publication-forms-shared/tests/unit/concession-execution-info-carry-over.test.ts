import { describe, expect, it } from "vitest";

import { bgProvider } from "../../application/providers/bg/bg-provider";
import { buildConcessionExecutionInfoCarriedOverAnswers } from "../../application/providers/bg/seeds/concession-execution-info.seed";
import type { PublicationFormAnswers } from "../../domain";
import { BgPublicationFormKey } from "../../domain/bg-form-keys";

const formKey = BgPublicationFormKey.ConcessionExecutionInfo;

const fulfilledEntryConditions = {
    "entryConditions.status#0": "exists",
    "entryConditions.fulfilled#0": "yes",
    "entryConditions.fulfilledDate#0": "2024-06-01",
} as const;

const objectTransfer = {
    "objectTransfer.applicability#0": "applicableForYear",
    "objectTransfer.date#0": "2024-07-15",
    "objectTransfer.inTime#0": "yes",
} as const;

// Answers that describe the year they were filed for and nothing beyond it.
const yearOnlyAnswers = {
    "concessionaire.name#0": "Морски плажове ЕООД",
    "interest.currentYear.hasDueAmounts#0": "yes",
    "interest.currentYear.amountDue#0": "150",
    "additionalInformation#0": "Без забележки.",
} as const;

function previousReport(
    values: Readonly<Record<string, string>>,
    overrides: Partial<PublicationFormAnswers> = {},
): PublicationFormAnswers {
    return {
        formKey,
        providerVersion: "v1",
        values,
        repeatableInstances: { "services.items#0": 2 },
        ...overrides,
    };
}

describe("buildConcessionExecutionInfoCarriedOverAnswers", () => {
    describe("success", () => {
        it("carries 3.1 once the conditions precedent were fulfilled on a date, and 3.2 verbatim", () => {
            // Arrange
            const previous = previousReport({
                ...fulfilledEntryConditions,
                "entryConditions.unfulfilledDescription#0": "остаряло описание",
                ...objectTransfer,
                ...yearOnlyAnswers,
            });

            // Act
            const carried =
                buildConcessionExecutionInfoCarriedOverAnswers(previous);

            // Assert
            expect(carried.values).toEqual({
                ...fulfilledEntryConditions,
                ...objectTransfer,
            });
            expect(carried.repeatableInstances).toEqual({});
        });

        it.each([
            ["no conditions precedent", { "entryConditions.status#0": "none" }],
            [
                "conditions still unfulfilled",
                {
                    "entryConditions.status#0": "exists",
                    "entryConditions.fulfilled#0": "no",
                    "entryConditions.unfulfilledDescription#0":
                        "чака се решение",
                },
            ],
            [
                "fulfilled without a date",
                {
                    "entryConditions.status#0": "exists",
                    "entryConditions.fulfilled#0": "yes",
                },
            ],
        ])(
            "carries nothing of 3.1 when the previous report answered %s",
            (_case, entryConditions) => {
                // Arrange
                const previous = previousReport({
                    ...entryConditions,
                    ...objectTransfer,
                });

                // Act
                const carried =
                    buildConcessionExecutionInfoCarriedOverAnswers(previous);

                // Assert
                expect(carried.values).toEqual(objectTransfer);
            },
        );

        it("carries 3.2 as it was answered, a not-applicable year included", () => {
            // Arrange
            const previous = previousReport({
                "objectTransfer.applicability#0": "notApplicable",
                ...yearOnlyAnswers,
            });

            // Act
            const carried =
                buildConcessionExecutionInfoCarriedOverAnswers(previous);

            // Assert
            expect(carried.values).toEqual({
                "objectTransfer.applicability#0": "notApplicable",
            });
        });

        it("reads the first answered entry of a list answer when carrying 3.1", () => {
            // Arrange
            const previous: PublicationFormAnswers = {
                formKey,
                providerVersion: "v1",
                values: {
                    "entryConditions.status#0": ["", "exists"],
                    "entryConditions.fulfilled#0": ["yes"],
                    "entryConditions.fulfilledDate#0": ["2024-06-01"],
                },
                repeatableInstances: {},
            };

            // Act
            const carried =
                buildConcessionExecutionInfoCarriedOverAnswers(previous);

            // Assert
            expect(carried.values).toEqual({
                "entryConditions.status#0": "exists",
                "entryConditions.fulfilled#0": "yes",
                "entryConditions.fulfilledDate#0": "2024-06-01",
            });
        });

        it("treats a list answer with no non-empty entry as unanswered", () => {
            // Arrange
            const previous: PublicationFormAnswers = {
                formKey,
                providerVersion: "v1",
                values: {
                    "entryConditions.status#0": ["", " "],
                    "entryConditions.fulfilled#0": "yes",
                    "entryConditions.fulfilledDate#0": "2024-06-01",
                },
                repeatableInstances: {},
            };

            // Act
            const carried =
                buildConcessionExecutionInfoCarriedOverAnswers(previous);

            // Assert
            expect(carried.values).toEqual({});
        });

        it("carries nothing from a report that answered neither 3.1 nor 3.2", () => {
            // Act
            const carried = buildConcessionExecutionInfoCarriedOverAnswers(
                previousReport(yearOnlyAnswers),
            );

            // Assert
            expect(carried).toEqual({ values: {}, repeatableInstances: {} });
        });
    });
});

describe("bgProvider.buildCarriedOverAnswers", () => {
    describe("success", () => {
        it("routes the execution-info form to its own carry-over", () => {
            // Arrange
            const build = bgProvider.buildCarriedOverAnswers;
            if (!build) {
                throw new Error(
                    "Expected the bg provider to carry answers over.",
                );
            }

            // Act
            const carried = build(
                formKey,
                "v1",
                previousReport({
                    ...fulfilledEntryConditions,
                    ...objectTransfer,
                }),
            );

            // Assert
            expect(carried.values).toEqual({
                ...fulfilledEntryConditions,
                ...objectTransfer,
            });
        });

        it("carries nothing into a form from a form of another key", () => {
            // Arrange
            const build = bgProvider.buildCarriedOverAnswers;
            if (!build) {
                throw new Error(
                    "Expected the bg provider to carry answers over.",
                );
            }
            const awardNotice = previousReport(
                { ...fulfilledEntryConditions, ...objectTransfer },
                { formKey: BgPublicationFormKey.ZkConcessionAwardNotice },
            );

            // Act
            const intoReport = build(formKey, "v1", awardNotice);
            const intoAwardNotice = build(
                BgPublicationFormKey.ZkConcessionAwardNotice,
                "v1",
                previousReport({
                    ...fulfilledEntryConditions,
                    ...objectTransfer,
                }),
            );

            // Assert
            expect(intoReport).toEqual({ values: {}, repeatableInstances: {} });
            expect(intoAwardNotice).toEqual({
                values: {},
                repeatableInstances: {},
            });
        });
    });
});
