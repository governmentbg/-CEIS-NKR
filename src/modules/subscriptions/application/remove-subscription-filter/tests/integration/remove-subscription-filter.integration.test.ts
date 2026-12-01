import { describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    uniqueEmail,
    uniqueName,
} from "@/tests/integration/unique-fixture-data";
import { SubscriptionFilterType } from "../../../../domain/subscription-filter-type";
import { emailSubscriptionTestingRepository } from "../../../../tests/integration/email-subscription-testing-repository";
import { subscribeEmailToFilter } from "../../../subscribe-email-to-filter/subscribe-email-to-filter";
import { removeSubscriptionFilter } from "../../remove-subscription-filter";
import { removeSubscriptionFilterAction } from "../../remove-subscription-filter.action";

const missingEmailSubscriptionId = "00000000-0000-7000-8000-000000000000";
const missingFilterId = "00000000-0000-7000-8000-000000000001";

interface SeededFilter {
    readonly emailSubscriptionId: string;
    readonly filterId: string;
}

async function seedSubscriptionWithFilter(
    email: string,
): Promise<SeededFilter> {
    await subscribeEmailToFilter({
        email,
        locale: "bg",
        type: SubscriptionFilterType.NewProcedures,
        filter: { concessionName: uniqueName("Sunny Beach") },
        canonicalFilterKey: "key-1",
    });

    const subscription =
        await emailSubscriptionTestingRepository.findByEmail(email);
    const filter = subscription?.filters[0];
    if (!subscription || !filter) {
        throw new Error("Expected the seeded subscription filter to exist.");
    }

    return { emailSubscriptionId: subscription.id, filterId: filter.id };
}

describe("removeSubscriptionFilter", () => {
    describe("success", () => {
        it("removes the filter from the persisted subscription", async () => {
            // Arrange
            const email = uniqueEmail("remove-filter-success");
            const { emailSubscriptionId, filterId } =
                await seedSubscriptionWithFilter(email);

            // Act
            const result = await removeSubscriptionFilter({
                emailSubscriptionId,
                filterId,
            });

            // Assert
            expectSuccessResult(result);
            const subscription =
                await emailSubscriptionTestingRepository.findByEmail(email);
            expect(subscription?.filters).toHaveLength(0);
        });
    });

    describe("failure", () => {
        it("rejects when the email subscription does not exist", async () => {
            // Act
            const result = await removeSubscriptionFilter({
                emailSubscriptionId: missingEmailSubscriptionId,
                filterId: missingFilterId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });
    });
});

describe("removeSubscriptionFilterAction", () => {
    describe("success", () => {
        it("removes the filter for a valid subscription id and filter id", async () => {
            // Arrange
            const email = uniqueEmail("remove-filter-action-success");
            const { emailSubscriptionId, filterId } =
                await seedSubscriptionWithFilter(email);

            // Act
            const result = await removeSubscriptionFilterAction({
                emailSubscriptionId,
                filterId,
            });

            // Assert
            expectSuccessResult(result);
            const subscription =
                await emailSubscriptionTestingRepository.findByEmail(email);
            expect(subscription?.filters).toHaveLength(0);
        });
    });

    describe("failure", () => {
        it("rejects a malformed filter id", async () => {
            // Act
            const result = await removeSubscriptionFilterAction({
                emailSubscriptionId: missingEmailSubscriptionId,
                filterId: "not-a-uuid",
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["filterId"]],
            });
        });
    });
});
