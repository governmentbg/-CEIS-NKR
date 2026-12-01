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
import { addSubscriptionFilter } from "../../../add-subscription-filter/add-subscription-filter";
import { subscribeEmailToFilter } from "../../../subscribe-email-to-filter/subscribe-email-to-filter";
import { updateSubscriptionFilter } from "../../update-subscription-filter";
import { updateSubscriptionFilterAction } from "../../update-subscription-filter.action";

const missingEmailSubscriptionId = "00000000-0000-7000-8000-000000000000";
const missingFilterId = "00000000-0000-7000-8000-000000000001";

interface SeededFilter {
    readonly emailSubscriptionId: string;
    readonly filterId: string;
}

async function seedSubscriptionWithFilter(
    email: string,
    concessionName = uniqueName("Sunny Beach"),
): Promise<SeededFilter> {
    await subscribeEmailToFilter({
        email,
        locale: "bg",
        type: SubscriptionFilterType.NewProcedures,
        filter: { concessionName },
        canonicalFilterKey: "key-1",
    });

    const subscription =
        await emailSubscriptionTestingRepository.findByEmail(email);
    const addedFilter = subscription?.filters[0];
    if (!subscription || !addedFilter) {
        throw new Error("Expected the seeded subscription filter to exist.");
    }

    return { emailSubscriptionId: subscription.id, filterId: addedFilter.id };
}

describe("updateSubscriptionFilter", () => {
    describe("success", () => {
        it("updates the filter in place and keeps the same filter identity", async () => {
            // Arrange
            const email = uniqueEmail("update-filter-success");
            const { emailSubscriptionId, filterId } =
                await seedSubscriptionWithFilter(email);
            const updatedConcessionName = uniqueName("Golden Sands");

            // Act
            const result = await updateSubscriptionFilter({
                emailSubscriptionId,
                filterId,
                type: SubscriptionFilterType.NewProcedures,
                filters: { concessionName: updatedConcessionName },
            });

            // Assert
            expectSuccessResult(result);
            const subscription =
                await emailSubscriptionTestingRepository.findByEmail(email);
            const filter = subscription?.filters.find(
                (candidate) => candidate.id === filterId,
            );
            expect(subscription?.filters).toHaveLength(1);
            expect(filter?.filter).toMatchObject({
                concessionName: updatedConcessionName,
            });
        });
    });

    describe("failure", () => {
        it("rejects when the email subscription does not exist", async () => {
            // Act
            const result = await updateSubscriptionFilter({
                emailSubscriptionId: missingEmailSubscriptionId,
                filterId: missingFilterId,
                type: SubscriptionFilterType.NewProcedures,
                filters: { concessionName: "Sunny Beach" },
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("rejects an update that collides with a sibling filter, leaving it unchanged", async () => {
            // Arrange
            const email = uniqueEmail("update-filter-duplicate");
            const originalConcessionName = uniqueName("Sunny Beach");
            const { emailSubscriptionId, filterId } =
                await seedSubscriptionWithFilter(email, originalConcessionName);
            const collidingConcessionName = uniqueName("Golden Sands");
            await addSubscriptionFilter({
                emailSubscriptionId,
                type: SubscriptionFilterType.NewProcedures,
                filters: { concessionName: collidingConcessionName },
            });

            // Act
            const result = await updateSubscriptionFilter({
                emailSubscriptionId,
                filterId,
                type: SubscriptionFilterType.NewProcedures,
                filters: { concessionName: collidingConcessionName },
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["filters"]],
            });
            const subscription =
                await emailSubscriptionTestingRepository.findByEmail(email);
            const filter = subscription?.filters.find(
                (candidate) => candidate.id === filterId,
            );
            expect(filter?.filter).toEqual({
                concessionName: originalConcessionName,
            });
        });
    });
});

describe("updateSubscriptionFilterAction", () => {
    describe("success", () => {
        it("updates the filter for a valid subscription id, filter id, and filters shape", async () => {
            // Arrange
            const email = uniqueEmail("update-filter-action-success");
            const { emailSubscriptionId, filterId } =
                await seedSubscriptionWithFilter(email);
            const filters = { concessionName: uniqueName("Golden Sands") };

            // Act
            const result = await updateSubscriptionFilterAction({
                emailSubscriptionId,
                filterId,
                type: SubscriptionFilterType.NewProcedures,
                filters,
            });

            // Assert
            expectSuccessResult(result);
            const subscription =
                await emailSubscriptionTestingRepository.findByEmail(email);
            const filter = subscription?.filters.find(
                (candidate) => candidate.id === filterId,
            );
            expect(filter?.filter).toMatchObject({
                concessionName: filters.concessionName,
            });
        });
    });

    describe("failure", () => {
        it("rejects a malformed filter id", async () => {
            // Act
            const result = await updateSubscriptionFilterAction({
                emailSubscriptionId: missingEmailSubscriptionId,
                filterId: "not-a-uuid",
                type: SubscriptionFilterType.NewProcedures,
                filters: { concessionName: "Sunny Beach" },
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["filterId"]],
            });
        });
    });
});
