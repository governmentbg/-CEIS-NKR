import { describe, expect, it } from "vitest";

import {
    buildZkAwardNoticeConcedentOrganizationValues,
    buildZkAwardNoticeInitialAnswers,
    buildZkAwardNoticeReadOnlyNodeKeys,
} from "../../application/providers/bg/seeds/zk-award-notice.seed";
import type { ConcedentOrganizationSeedData } from "../../domain";

const organization: ConcedentOrganizationSeedData = {
    name: "Община Варна",
    cityName: "Варна",
    nutsCode: "BG331",
    postCode: "9000",
    streetAddress: "бул. Осми приморски полк № 43",
    email: "concessions@varna.bg",
    websiteUrl: "https://varna.bg",
    phoneNumber: "+359 52 820 000",
    faxNumber: "+359 52 820 001",
};

describe("buildZkAwardNoticeConcedentOrganizationValues", () => {
    describe("success", () => {
        it("maps the grantor's contact block onto their answers and leaves the name to its binding", () => {
            // Act
            const values =
                buildZkAwardNoticeConcedentOrganizationValues(organization);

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
                buildZkAwardNoticeConcedentOrganizationValues(organization);

            // Assert
            expect(values).not.toHaveProperty("grantor.type#0");
        });

        it("maps a blank profile field to an empty string so a later sync can clear it", () => {
            // Act
            const values = buildZkAwardNoticeConcedentOrganizationValues({
                name: organization.name,
            });

            // Assert
            expect(values["grantor.email#0"]).toBe("");
            expect(values["grantor.fax#0"]).toBe("");
        });
    });
});

describe("buildZkAwardNoticeInitialAnswers", () => {
    describe("success", () => {
        it("seeds the grantor block from the concedent organization", () => {
            // Act
            const { values } = buildZkAwardNoticeInitialAnswers({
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
            const { values } = buildZkAwardNoticeInitialAnswers({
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
                buildZkAwardNoticeInitialAnswers({});

            // Assert
            expect(values).toEqual({});
            expect(repeatableInstances).toEqual({});
        });

        it("seeds no grantor type, which the concession's own binding supplies", () => {
            // Act
            const { values } = buildZkAwardNoticeInitialAnswers({
                concedentOrganization: organization,
            });

            // Assert
            expect(values["grantor.type#0"]).toBeUndefined();
        });
    });
});

describe("buildZkAwardNoticeReadOnlyNodeKeys", () => {
    describe("success", () => {
        it("locks exactly the answers the concedent profile keeps refreshed", () => {
            // Act
            const readOnlyNodeKeys = buildZkAwardNoticeReadOnlyNodeKeys();

            // Assert
            expect([...readOnlyNodeKeys].sort()).toEqual(
                Object.keys(
                    buildZkAwardNoticeConcedentOrganizationValues({ name: "" }),
                ).sort(),
            );
            expect(new Set(readOnlyNodeKeys).size).toBe(
                readOnlyNodeKeys.length,
            );
        });

        it("leaves the fields the officer types out of the locked set", () => {
            // Act
            const readOnlyNodeKeys = buildZkAwardNoticeReadOnlyNodeKeys();

            // Assert
            expect(readOnlyNodeKeys).not.toContain(
                "concessionaireCorrespondenceAddress.settlement#0",
            );
            expect(readOnlyNodeKeys).not.toContain("economicActivities#0");
        });
    });
});
