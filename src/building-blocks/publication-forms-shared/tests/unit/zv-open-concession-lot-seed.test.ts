import { describe, expect, it } from "vitest";

import {
    buildZvOpenConcessionLotConcedentOrganizationValues,
    buildZvOpenConcessionLotInitialAnswers,
    buildZvOpenConcessionLotReadOnlyNodeKeys,
} from "../../application/providers/bg/seeds/zv-open-concession-lot.seed";
import type { ConcedentOrganizationSeedData } from "../../domain";

const organization: ConcedentOrganizationSeedData = {
    name: "Община Велинград",
    cityName: "Велинград",
    nutsCode: "BG423",
    postCode: "4600",
    streetAddress: "бул. Хан Аспарух № 35",
    email: "obshtina@velingrad.bg",
    websiteUrl: "https://velingrad.bg",
    phoneNumber: "+359 359 5 20 19",
    faxNumber: "+359 359 5 43 41",
};

// The one statutory fixed value the specification marks auto-generated: под ЗВ
// the subject is the statute's own wording. The grantor, the organ title and
// the ownership type are bound, not seeded.
const statutoryAnswers = {
    "concessionSubject#0": "добив на минерална вода",
};

describe("buildZvOpenConcessionLotConcedentOrganizationValues", () => {
    describe("success", () => {
        it("maps the grantor's municipality and the signing authority's contact block onto their answers", () => {
            // Act
            const values =
                buildZvOpenConcessionLotConcedentOrganizationValues(
                    organization,
                );

            // Assert
            expect(values).toEqual({
                "grantor.municipality#0": organization.name,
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

        // The statutory constant is the statute's wording, not the concedent
        // profile's, so a profile edit re-applying this map must not touch it.
        it("leaves the statutory constant out, so a profile edit cannot rewrite it", () => {
            // Act
            const values =
                buildZvOpenConcessionLotConcedentOrganizationValues(
                    organization,
                );

            // Assert
            for (const statutoryKey of Object.keys(statutoryAnswers)) {
                expect(values).not.toHaveProperty(statutoryKey);
            }
        });

        it("maps a blank profile field to an empty string so a later sync can clear it", () => {
            // Act
            const values = buildZvOpenConcessionLotConcedentOrganizationValues({
                name: organization.name,
            });

            // Assert
            expect(values["contractSigningAuthority.email#0"]).toBe("");
            expect(values["contractSigningAuthority.fax#0"]).toBe("");
        });
    });
});

describe("buildZvOpenConcessionLotInitialAnswers", () => {
    describe("success", () => {
        it("seeds exactly the statutory constant for a concession with no concedent profile", () => {
            // Act
            const { values, repeatableInstances } =
                buildZvOpenConcessionLotInitialAnswers({});

            // Assert
            expect(values).toEqual(statutoryAnswers);
            expect(repeatableInstances).toEqual({});
        });

        it("seeds the grantor municipality and the signing authority's contacts from the concedent organization on top of the constant", () => {
            // Act
            const { values } = buildZvOpenConcessionLotInitialAnswers({
                concedentOrganization: organization,
            });

            // Assert
            expect(values).toEqual({
                ...statutoryAnswers,
                ...buildZvOpenConcessionLotConcedentOrganizationValues(
                    organization,
                ),
            });
        });

        it("skips a blank concedent field rather than seeding an empty answer", () => {
            // Act
            const { values } = buildZvOpenConcessionLotInitialAnswers({
                concedentOrganization: { name: organization.name },
            });

            // Assert
            expect(values).toEqual({
                ...statutoryAnswers,
                "grantor.municipality#0": organization.name,
            });
            expect(values["contractSigningAuthority.email#0"]).toBeUndefined();
        });
    });
});

describe("buildZvOpenConcessionLotReadOnlyNodeKeys", () => {
    describe("success", () => {
        it("locks exactly the statutory answer and the concedent-managed block", () => {
            // Act
            const readOnlyNodeKeys = buildZvOpenConcessionLotReadOnlyNodeKeys();

            // Assert
            expect([...readOnlyNodeKeys].sort()).toEqual(
                [
                    ...Object.keys(statutoryAnswers),
                    ...Object.keys(
                        buildZvOpenConcessionLotConcedentOrganizationValues({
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
            const readOnlyNodeKeys = buildZvOpenConcessionLotReadOnlyNodeKeys();

            // Assert
            expect(readOnlyNodeKeys).not.toContain("deposit.name#0");
            expect(readOnlyNodeKeys).not.toContain(
                "waterIntakeFacilities.name#0",
            );
        });
    });
});
