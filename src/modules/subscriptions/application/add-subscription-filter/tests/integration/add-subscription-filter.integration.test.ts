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
import { toCanonicalFilterKey } from "../../../../domain/canonical-subscription-filter";
import { canonicalizeNewProceduresFilter } from "../../../../domain/new-procedures-filter";
import { SubscriptionFilterType } from "../../../../domain/subscription-filter-type";
import { hashCanonicalFilterKey } from "../../../../infrastructure/canonical-filter-key-hash";
import { emailSubscriptionTestingRepository } from "../../../../tests/integration/email-subscription-testing-repository";
import { subscribeEmailToFilter } from "../../../subscribe-email-to-filter/subscribe-email-to-filter";
import { addSubscriptionFilter } from "../../add-subscription-filter";
import { addSubscriptionFilterAction } from "../../add-subscription-filter.action";

const missingEmailSubscriptionId = "00000000-0000-7000-8000-000000000000";

interface SeededSubscription {
    readonly emailSubscriptionId: string;
    readonly concessionName: string;
}

async function seedSubscription(email: string): Promise<SeededSubscription> {
    const concessionName = uniqueName("Sunny Beach");
    const canonicalFilter = canonicalizeNewProceduresFilter({
        concessionName,
    });
    await subscribeEmailToFilter({
        email,
        locale: "bg",
        type: SubscriptionFilterType.NewProcedures,
        filter: canonicalFilter,
        canonicalFilterKey: hashCanonicalFilterKey(
            toCanonicalFilterKey(canonicalFilter),
        ),
    });

    const subscription =
        await emailSubscriptionTestingRepository.findByEmail(email);
    if (!subscription) {
        throw new Error("Expected the seeded subscription to exist.");
    }

    return { emailSubscriptionId: subscription.id, concessionName };
}

describe("addSubscriptionFilter", () => {
    describe("success", () => {
        it("adds a second filter to an existing subscription", async () => {
            // Arrange
            const email = uniqueEmail("add-filter-success");
            const { emailSubscriptionId } = await seedSubscription(email);
            const filters = { concessionName: uniqueName("Golden Sands") };

            // Act
            const result = await addSubscriptionFilter({
                emailSubscriptionId,
                type: SubscriptionFilterType.NewConcessions,
                filters,
            });

            // Assert
            expectSuccessResult(result);
            const subscription =
                await emailSubscriptionTestingRepository.findByEmail(email);
            expect(subscription?.filters).toHaveLength(2);
        });
    });

    describe("failure", () => {
        it("rejects when the email subscription does not exist", async () => {
            // Act
            const result = await addSubscriptionFilter({
                emailSubscriptionId: missingEmailSubscriptionId,
                type: SubscriptionFilterType.NewProcedures,
                filters: { concessionName: "Sunny Beach" },
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("rejects an exact duplicate filter without changing the filter count", async () => {
            // Arrange
            const email = uniqueEmail("add-filter-duplicate");
            const { emailSubscriptionId, concessionName } =
                await seedSubscription(email);

            // Act
            const result = await addSubscriptionFilter({
                emailSubscriptionId,
                type: SubscriptionFilterType.NewProcedures,
                filters: { concessionName },
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["filters"]],
            });
            const subscription =
                await emailSubscriptionTestingRepository.findByEmail(email);
            expect(subscription?.filters).toHaveLength(1);
        });
    });
});

describe("addSubscriptionFilterAction", () => {
    describe("success", () => {
        it("adds a filter for a valid subscription id and filters shape", async () => {
            // Arrange
            const email = uniqueEmail("add-filter-action-success");
            const { emailSubscriptionId } = await seedSubscription(email);
            const filters = { concessionName: uniqueName("Golden Sands") };

            // Act
            const result = await addSubscriptionFilterAction({
                emailSubscriptionId,
                type: SubscriptionFilterType.NewConcessions,
                filters,
            });

            // Assert
            expectSuccessResult(result);
            const subscription =
                await emailSubscriptionTestingRepository.findByEmail(email);
            expect(subscription?.filters).toHaveLength(2);
        });
    });

    describe("failure", () => {
        it("rejects a malformed email subscription id", async () => {
            // Act
            const result = await addSubscriptionFilterAction({
                emailSubscriptionId: "not-a-uuid",
                type: SubscriptionFilterType.NewProcedures,
                filters: { concessionName: "Sunny Beach" },
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["emailSubscriptionId"]],
            });
        });
    });
});
