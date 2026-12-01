import { describe, expect, it } from "vitest";

import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { EmailSubscription } from "../../domain/email-subscription";
import { SubscriptionFilterType } from "../../domain/subscription-filter-type";

const concessionKey = '{"concessionName":"Sunny Beach"}';

describe("EmailSubscription.create", () => {
    describe("failure", () => {
        it("rejects an email address that is not valid", () => {
            // Arrange
            const invalidEmail = "not-an-email";

            // Act
            const result = EmailSubscription.create({
                email: invalidEmail,
                locale: "bg",
            });

            // Assert
            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["email"]],
            });
        });
    });
});

describe("EmailSubscription.updateFilter", () => {
    describe("failure", () => {
        it("refuses a blank canonical filter key and keeps the existing filter", () => {
            // Arrange
            const created = EmailSubscription.create({
                email: "subscriber@example.test",
                locale: "bg",
            });
            expectSuccessResult(created);
            const subscription = created.value;
            expectSuccessResult(
                subscription.addFilter({
                    type: SubscriptionFilterType.NewProcedures,
                    filter: { concessionName: "Sunny Beach" },
                    canonicalFilterKey: concessionKey,
                }),
            );
            const filter = subscription.filters.find(
                (candidate) => candidate.canonicalFilterKey === concessionKey,
            );

            // Act
            const result = subscription.updateFilter({
                filterId: filter?.id ?? "",
                type: SubscriptionFilterType.NewProcedures,
                filter: { concessionName: "Blank" },
                canonicalFilterKey: "   ",
            });

            // Assert
            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["canonicalFilterKey"]],
            });
            expect(filter?.canonicalFilterKey).toBe(concessionKey);
        });
    });
});
