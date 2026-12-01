import { describe, expect, it } from "vitest";

import {
    buildZuchkAwardNoticeConcedentOrganizationValues,
    buildZuchkAwardNoticeInitialAnswers,
    buildZuchkAwardNoticeReadOnlyNodeKeys,
} from "../../application/providers/bg/seeds/zuchk-award-notice.seed";
import type { ConcedentOrganizationSeedData } from "../../domain";

const organization: ConcedentOrganizationSeedData = {
    name: "Община Несебър",
    cityName: "Несебър",
    nutsCode: "BG341",
    postCode: "8230",
    streetAddress: "ул. Еделвайс № 10",
    email: "concessions@nesebar.bg",
    websiteUrl: "https://nesebar.bg",
    phoneNumber: "+359 554 29 399",
    faxNumber: "+359 554 29 340",
};

describe("buildZuchkAwardNoticeConcedentOrganizationValues", () => {
    describe("success", () => {
        it("maps the grantor's contact block onto their answers and leaves the name to its binding", () => {
            // Act
            const values =
                buildZuchkAwardNoticeConcedentOrganizationValues(organization);

            // Assert
            expect(values).toEqual({
                "grantor.address.settlement#0": organization.cityName,
                "grantor.address.nutsCode#0": organization.nutsCode,
                "grantor.address.postalCode#0": organization.postCode,
                "grantor.address.streetAddress#0": organization.streetAddress,
                "grantor.email#0": organization.email,
                "grantor.website#0": organization.websiteUrl,
                "grantor.phone#0": organization.phoneNumber,
                "grantor.fax#0": organization.faxNumber,
            });
        });

        // A joint concession's grantor is the agreement rather than the
        // conducting concedent's own type, so re-applying this map on a profile
        // edit would revert such a notice to minister or mayor. The concession
        // answers it instead, through the `concedent.grantorTypeCode` binding.
        it("leaves the grantor type out, so a profile edit cannot recompute it", () => {
            // Act
            const values =
                buildZuchkAwardNoticeConcedentOrganizationValues(organization);

            // Assert
            expect(values).not.toHaveProperty("grantor.type#0");
        });

        // The two statutory constants a ЗУЧК notice carries are bound, not
        // seeded: a seeded answer is the app's to re-apply, and neither the
        // concession subject nor the procedure type comes from the concedent.
        it("seeds neither of the two fixed statutory texts", () => {
            // Act
            const values =
                buildZuchkAwardNoticeConcedentOrganizationValues(organization);

            // Assert
            expect(values).not.toHaveProperty("concessionSubject.name#0");
            expect(values).not.toHaveProperty("procedureType#0");
        });

        it("maps a blank profile field to an empty string so a later sync can clear it", () => {
            // Act
            const values = buildZuchkAwardNoticeConcedentOrganizationValues({
                name: organization.name,
            });

            // Assert
            expect(values["grantor.email#0"]).toBe("");
            expect(values["grantor.fax#0"]).toBe("");
        });
    });
});

describe("buildZuchkAwardNoticeInitialAnswers", () => {
    describe("success", () => {
        it("seeds the grantor block from the concedent organization", () => {
            // Act
            const { values } = buildZuchkAwardNoticeInitialAnswers({
                concedentOrganization: organization,
            });

            // Assert
            expect(values["grantor.name#0"]).toBeUndefined();
            expect(values["grantor.address.nutsCode#0"]).toBe(
                organization.nutsCode,
            );
            expect(values["grantor.phone#0"]).toBe(organization.phoneNumber);
        });

        it("skips a blank concedent field rather than seeding an empty answer", () => {
            // Act
            const { values } = buildZuchkAwardNoticeInitialAnswers({
                concedentOrganization: {
                    name: organization.name,
                    phoneNumber: organization.phoneNumber,
                },
            });

            // Assert
            expect(values["grantor.phone#0"]).toBe(organization.phoneNumber);
            expect(values["grantor.email#0"]).toBeUndefined();
        });

        it("seeds nothing at all for a concession with no concedent profile", () => {
            // Act
            const { values, repeatableInstances } =
                buildZuchkAwardNoticeInitialAnswers({});

            // Assert
            expect(values).toEqual({});
            expect(repeatableInstances).toEqual({});
        });

        it("seeds no grantor type, which the concession's own binding supplies", () => {
            // Act
            const { values } = buildZuchkAwardNoticeInitialAnswers({
                concedentOrganization: organization,
            });

            // Assert
            expect(values["grantor.type#0"]).toBeUndefined();
        });
    });
});

describe("buildZuchkAwardNoticeReadOnlyNodeKeys", () => {
    describe("success", () => {
        it("locks exactly the answers the concedent profile keeps refreshed", () => {
            // Act
            const readOnlyNodeKeys = buildZuchkAwardNoticeReadOnlyNodeKeys();

            // Assert
            expect([...readOnlyNodeKeys].sort()).toEqual(
                Object.keys(
                    buildZuchkAwardNoticeConcedentOrganizationValues({
                        name: "",
                    }),
                ).sort(),
            );
            expect(new Set(readOnlyNodeKeys).size).toBe(
                readOnlyNodeKeys.length,
            );
        });

        it("leaves the fields the officer types out of the locked set", () => {
            // Act
            const readOnlyNodeKeys = buildZuchkAwardNoticeReadOnlyNodeKeys();

            // Assert
            expect(readOnlyNodeKeys).not.toContain("seaBeachName#0");
            expect(readOnlyNodeKeys).not.toContain(
                "contractSigningAuthority#0",
            );
            expect(readOnlyNodeKeys).not.toContain("submittedOffersCount#0");
        });
    });
});
