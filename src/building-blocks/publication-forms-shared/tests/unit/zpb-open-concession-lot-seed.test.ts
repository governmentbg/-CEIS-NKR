import { describe, expect, it } from "vitest";

import {
    buildZpbOpenConcessionLotConcedentOrganizationValues,
    buildZpbOpenConcessionLotInitialAnswers,
    buildZpbOpenConcessionLotReadOnlyNodeKeys,
} from "../../application/providers/bg/seeds/zpb-open-concession-lot.seed";
import type { ConcedentOrganizationSeedData } from "../../domain";

const organization: ConcedentOrganizationSeedData = {
    name: "Министерство на енергетиката",
    cityName: "София",
    nutsCode: "BG411",
    postCode: "1000",
    streetAddress: "ул. Триадица № 8",
    email: "e-energy@me.government.bg",
    websiteUrl: "https://me.government.bg",
    phoneNumber: "+359 2 9263 152",
    faxNumber: "+359 2 980 76 30",
};

// The statutory fixed values the specification marks auto-generated: под ЗПБ
// the grantor, the signing authority and the concession subject are the
// statute's own wording, not the author's.
const statutoryAnswers = {
    "grantor#0": "Министерският съвет",
    "contractSigningAuthority.title#0": "Министърът на енергетиката",
    "concessionSubject#0":
        "добив на подземни богатства по чл. 2, ал. 1 от Закона за подземните богатства",
};

describe("buildZpbOpenConcessionLotConcedentOrganizationValues", () => {
    describe("success", () => {
        it("maps the signing authority's address and contact block onto their answers", () => {
            // Act
            const values =
                buildZpbOpenConcessionLotConcedentOrganizationValues(
                    organization,
                );

            // Assert
            expect(values).toEqual({
                "contractSigningAuthority.address.settlement#0":
                    organization.cityName,
                "contractSigningAuthority.address.nutsCode#0":
                    organization.nutsCode,
                "contractSigningAuthority.address.postalCode#0":
                    organization.postCode,
                "contractSigningAuthority.address.streetAddress#0":
                    organization.streetAddress,
                "contractSigningAuthority.email#0": organization.email,
                "contractSigningAuthority.website#0": organization.websiteUrl,
                "contractSigningAuthority.phone#0": organization.phoneNumber,
                "contractSigningAuthority.fax#0": organization.faxNumber,
            });
        });

        // The statutory constants are the statute's wording, not the concedent
        // profile's, so a profile edit re-applying this map must not touch them.
        it("leaves the statutory constants out, so a profile edit cannot rewrite them", () => {
            // Act
            const values =
                buildZpbOpenConcessionLotConcedentOrganizationValues(
                    organization,
                );

            // Assert
            for (const statutoryKey of Object.keys(statutoryAnswers)) {
                expect(values).not.toHaveProperty(statutoryKey);
            }
        });

        it("maps a blank profile field to an empty string so a later sync can clear it", () => {
            // Act
            const values = buildZpbOpenConcessionLotConcedentOrganizationValues(
                {
                    name: organization.name,
                },
            );

            // Assert
            expect(values["contractSigningAuthority.email#0"]).toBe("");
            expect(values["contractSigningAuthority.fax#0"]).toBe("");
        });
    });
});

describe("buildZpbOpenConcessionLotInitialAnswers", () => {
    describe("success", () => {
        it("seeds exactly the statutory constants for a concession with no concedent profile", () => {
            // Act
            const { values, repeatableInstances } =
                buildZpbOpenConcessionLotInitialAnswers({});

            // Assert
            expect(values).toEqual(statutoryAnswers);
            expect(repeatableInstances).toEqual({});
        });

        it("seeds the signing authority's contacts from the concedent organization on top of the constants", () => {
            // Act
            const { values } = buildZpbOpenConcessionLotInitialAnswers({
                concedentOrganization: organization,
            });

            // Assert
            expect(values).toEqual({
                ...statutoryAnswers,
                ...buildZpbOpenConcessionLotConcedentOrganizationValues(
                    organization,
                ),
            });
        });

        it("skips a blank concedent field rather than seeding an empty answer", () => {
            // Act
            const { values } = buildZpbOpenConcessionLotInitialAnswers({
                concedentOrganization: { name: organization.name },
            });

            // Assert
            expect(values).toEqual(statutoryAnswers);
            expect(values["contractSigningAuthority.email#0"]).toBeUndefined();
        });
    });
});

describe("buildZpbOpenConcessionLotReadOnlyNodeKeys", () => {
    describe("success", () => {
        it("locks exactly the statutory answers and the concedent-managed contact block", () => {
            // Act
            const readOnlyNodeKeys =
                buildZpbOpenConcessionLotReadOnlyNodeKeys();

            // Assert
            expect([...readOnlyNodeKeys].sort()).toEqual(
                [
                    ...Object.keys(statutoryAnswers),
                    ...Object.keys(
                        buildZpbOpenConcessionLotConcedentOrganizationValues({
                            name: "",
                        }),
                    ),
                ].sort(),
            );
            expect(new Set(readOnlyNodeKeys).size).toBe(
                readOnlyNodeKeys.length,
            );
        });

        it("leaves the fields the officer types out of the locked set", () => {
            // Act
            const readOnlyNodeKeys =
                buildZpbOpenConcessionLotReadOnlyNodeKeys();

            // Assert
            expect(readOnlyNodeKeys).not.toContain("deposit.description#0");
            expect(readOnlyNodeKeys).not.toContain(
                "concessionArea.areaValue#0",
            );
        });
    });
});
