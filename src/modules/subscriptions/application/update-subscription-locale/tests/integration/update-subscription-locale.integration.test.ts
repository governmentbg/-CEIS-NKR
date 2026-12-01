import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { featureFlags } from "@/building-blocks/application/feature-flags";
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
import { updateSubscriptionLocale } from "../../update-subscription-locale";
import { updateSubscriptionLocaleAction } from "../../update-subscription-locale.action";
import type { UpdateSubscriptionLocaleFormInput } from "../../update-subscription-locale.validation";

const missingEmailSubscriptionId = "00000000-0000-7000-8000-000000000000";

async function seedSubscription(email: string): Promise<string> {
    await subscribeEmailToFilter({
        email,
        locale: "bg",
        type: SubscriptionFilterType.NewProcedures,
        filter: { concessionName: uniqueName("Sunny Beach") },
        canonicalFilterKey: "key-1",
    });

    const subscription =
        await emailSubscriptionTestingRepository.findByEmail(email);
    if (!subscription) {
        throw new Error("Expected the seeded subscription to exist.");
    }

    return subscription.id;
}

describe("updateSubscriptionLocale", () => {
    describe("success", () => {
        it("persists the new locale", async () => {
            // Arrange
            const email = uniqueEmail("update-locale-success");
            const emailSubscriptionId = await seedSubscription(email);

            // Act
            const result = await updateSubscriptionLocale({
                emailSubscriptionId,
                locale: "en",
            });

            // Assert
            expectSuccessResult(result);
            const subscription =
                await emailSubscriptionTestingRepository.findByEmail(email);
            expect(subscription?.locale).toBe("en");
        });
    });

    describe("failure", () => {
        it("rejects when the email subscription does not exist", async () => {
            // Act
            const result = await updateSubscriptionLocale({
                emailSubscriptionId: missingEmailSubscriptionId,
                locale: "en",
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });
    });
});

describe("updateSubscriptionLocaleAction", () => {
    // The action gates on this flag before validation, so tests exercising
    // validation/persistence behaviour need it enabled regardless of the
    // FF_CAN_CHANGE_LANGUAGE value in the running environment.
    const originalCanChangeLanguage = featureFlags.canChangeLanguage;

    beforeEach(() => {
        featureFlags.canChangeLanguage = true;
    });

    afterEach(() => {
        featureFlags.canChangeLanguage = originalCanChangeLanguage;
    });

    describe("success", () => {
        it("persists the new locale for a valid subscription id and locale", async () => {
            // Arrange
            const email = uniqueEmail("update-locale-action-success");
            const emailSubscriptionId = await seedSubscription(email);

            // Act
            const result = await updateSubscriptionLocaleAction({
                emailSubscriptionId,
                locale: "en",
            });

            // Assert
            expectSuccessResult(result);
            const subscription =
                await emailSubscriptionTestingRepository.findByEmail(email);
            expect(subscription?.locale).toBe("en");
        });
    });

    describe("failure", () => {
        it("rejects an unsupported locale", async () => {
            // Act
            const result = await updateSubscriptionLocaleAction({
                emailSubscriptionId: missingEmailSubscriptionId,
                locale: "fr",
            } as unknown as UpdateSubscriptionLocaleFormInput);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["locale"]],
            });
        });

        it("rejects when the canChangeLanguage feature flag is disabled", async () => {
            // Arrange
            featureFlags.canChangeLanguage = false;

            // Act
            const result = await updateSubscriptionLocaleAction({
                emailSubscriptionId: missingEmailSubscriptionId,
                locale: "en",
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});
