import { describe, expect, it } from "vitest";

import {
    eformsProvider,
    getCurrentEformsSdkVersion,
} from "../../application/providers/eforms/eforms-provider";
import type { PublicationFormProvider } from "../../application/providers/publication-form-provider";
import type {
    ConcedentOrganizationSeedData,
    PublicationFormSeed,
} from "../../domain/publication-form-seed";

function requiredProviderMethod<K extends keyof PublicationFormProvider>(
    name: K,
): NonNullable<PublicationFormProvider[K]> {
    const method = eformsProvider[name];

    if (!method) {
        throw new Error(`Expected the eForms provider to implement ${name}.`);
    }

    return method as NonNullable<PublicationFormProvider[K]>;
}

const unknownFormKey = "ted:not-a-notice-subtype";
const concedentOrganization: ConcedentOrganizationSeedData = {
    name: "Община Пловдив",
};
const seed: PublicationFormSeed = { concedentOrganization };

describe("eformsProvider lookups for an unknown form key", () => {
    describe("success", () => {
        it("lists no field bindings", () => {
            // Act
            const bindings =
                requiredProviderMethod("listBindings")(unknownFormKey);

            // Assert
            expect(bindings).toEqual([]);
        });

        it("lists no read-only node keys", () => {
            // Act
            const nodeKeys = requiredProviderMethod("listReadOnlyNodeKeys")(
                unknownFormKey,
            );

            // Assert
            expect(nodeKeys).toEqual([]);
        });

        it("builds empty initial answers", () => {
            // Act
            const initialAnswers = requiredProviderMethod(
                "buildInitialAnswers",
            )(unknownFormKey, seed);

            // Assert
            expect(initialAnswers).toEqual({
                values: {},
                repeatableInstances: {},
            });
        });

        it("builds no concedent organization values", () => {
            // Act
            const values = requiredProviderMethod(
                "buildConcedentOrganizationValues",
            )(unknownFormKey, concedentOrganization);

            // Assert
            expect(values).toEqual({});
        });
    });
});

describe("getCurrentEformsSdkVersion", () => {
    describe("success", () => {
        it("returns the SDK version the provider is pinned to", () => {
            // Act
            const version = getCurrentEformsSdkVersion();

            // Assert
            expect(version).toBe("1.14.0");
        });
    });
});
