import { describe, expect, it } from "vitest";

import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { SubscriptionFilter } from "../../domain/subscription-filter";
import { SubscriptionFilterType } from "../../domain/subscription-filter-type";

const emailSubscriptionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const canonicalFilterKey = '{"concessionName":"Sunny Beach"}';

describe("SubscriptionFilter.create", () => {
    describe("failure", () => {
        it("rejects a filter that does not reference a valid email subscription", () => {
            // Arrange
            const invalidEmailSubscriptionId = "not-a-uuid";

            // Act
            const result = SubscriptionFilter.create({
                emailSubscriptionId: invalidEmailSubscriptionId,
                type: SubscriptionFilterType.NewProcedures,
                filter: { concessionName: "Sunny Beach" },
                canonicalFilterKey,
            });

            // Assert
            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["emailSubscriptionId"]],
            });
        });
    });
});

describe("SubscriptionFilter.update", () => {
    describe("failure", () => {
        it("refuses a blank canonical filter key and keeps the filter unchanged", () => {
            // Arrange
            const created = SubscriptionFilter.create({
                emailSubscriptionId,
                type: SubscriptionFilterType.NewProcedures,
                filter: { concessionName: "Sunny Beach" },
                canonicalFilterKey,
            });
            expectSuccessResult(created);
            const filter = created.value;

            // Act
            const result = filter.update({
                filter: { concessionName: "Blank" },
                canonicalFilterKey: "   ",
            });

            // Assert
            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["canonicalFilterKey"]],
            });
            expect(filter.canonicalFilterKey).toBe(canonicalFilterKey);
        });
    });
});
