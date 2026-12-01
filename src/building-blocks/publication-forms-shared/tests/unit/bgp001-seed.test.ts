import { describe, expect, it } from "vitest";

import {
    buildBgp001ConcedentOrganizationValues,
    buildBgp001InitialAnswers,
    buildBgp001ReadOnlyNodeKeys,
} from "../../application/providers/bg/seeds/bgp001.seed";
import type {
    ConcedentOrganizationSeedData,
    ConcedentOrganizationTouchPointSeedData,
} from "../../domain";

const serviceContact: ConcedentOrganizationTouchPointSeedData = {
    serviceName: "Дирекция „Концесии“",
    settlementId: "3ff1c2fe-0000-4000-8000-000000000001",
    nutsCode: "BG332",
    postCode: "9002",
    streetAddress: "ул. Преслав № 5",
    email: "concessions-desk@varna.bg",
    websiteUrl: "https://varna.bg/concessions",
    phoneNumber: "+359 52 820 100",
    faxNumber: "+359 52 820 101",
};

const organization: ConcedentOrganizationSeedData = {
    name: "Община Варна",
    cityName: "Варна",
    nutsCode: "BG331",
    postCode: "9000",
    streetAddress: "бул. Осми примоски полк № 43",
    email: "concessions@varna.bg",
    websiteUrl: "https://varna.bg",
    phoneNumber: "+359 52 820 000",
    faxNumber: "+359 52 820 001",
    touchPoint: serviceContact,
};

describe("buildBgp001ConcedentOrganizationValues", () => {
    describe("success", () => {
        it("maps every concedent contact field onto its grantor answer", () => {
            // Act
            const values = buildBgp001ConcedentOrganizationValues(organization);

            // Assert
            expect(values).toEqual({
                "additionalInformationOffice.name#0":
                    serviceContact.serviceName,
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

        // `grantor.type` is a form binding resolved from the procedure, because a
        // joint concession's grantor is the agreement rather than the conducting
        // concedent's own type. Left in this map, a profile edit would recompute
        // it and revert a joint notice to minister or mayor.
        it("leaves the grantor type out, so a profile edit cannot recompute it", () => {
            // Act
            const values = buildBgp001ConcedentOrganizationValues(organization);

            // Assert
            expect(values).not.toHaveProperty("grantor.type#0");
        });

        it("maps a blank profile field to an empty string so a later sync can clear it", () => {
            // Act
            const values = buildBgp001ConcedentOrganizationValues({
                name: organization.name,
            });

            // Assert
            expect(values["additionalInformationOffice.name#0"]).toBe("");
            expect(values["grantor.email#0"]).toBe("");
            expect(values["grantor.fax#0"]).toBe("");
        });
    });
});

describe("buildBgp001InitialAnswers", () => {
    describe("success", () => {
        it("seeds the statutory review body and the appeal deadline", () => {
            // Act
            const { values } = buildBgp001InitialAnswers({});

            // Assert
            expect(values["reviewInformation.reviewBody.name#0"]).toBe(
                "Комисия за защита на конкуренцията",
            );
            expect(values["reviewInformation.reviewBody.settlement#0"]).toBe(
                "София",
            );
            expect(values["reviewInformation.appealDeadline#0"]).toMatch(
                /10-дневен срок/,
            );
        });

        it("seeds the grantor address from the concedent organization", () => {
            // Act
            const { values } = buildBgp001InitialAnswers({
                concedentOrganization: organization,
            });

            // Assert
            expect(values["grantor.address.nutsCode#0"]).toBe(
                organization.nutsCode,
            );
            expect(values["grantor.phone#0"]).toBe(organization.phoneNumber);
        });

        it("seeds no grantor type, which the procedure binding supplies", () => {
            // Act
            const { values } = buildBgp001InitialAnswers({
                concedentOrganization: organization,
            });

            // Assert
            expect(values["grantor.type#0"]).toBeUndefined();
        });

        it("seeds the additional-information office from the service contact", () => {
            // Act
            const { values } = buildBgp001InitialAnswers({
                concedentOrganization: organization,
            });

            // Assert
            expect(values["additionalInformationOffice.name#0"]).toBe(
                serviceContact.serviceName,
            );
            expect(
                values["additionalInformationOffice.address.settlement#0"],
            ).toBe(serviceContact.settlementId);
            expect(
                values["additionalInformationOffice.address.nutsCode#0"],
            ).toBe(serviceContact.nutsCode);
            expect(
                values["additionalInformationOffice.address.postalCode#0"],
            ).toBe(serviceContact.postCode);
            expect(
                values["additionalInformationOffice.address.streetAddress#0"],
            ).toBe(serviceContact.streetAddress);
            expect(values["additionalInformationOffice.email#0"]).toBe(
                serviceContact.email,
            );
            expect(values["additionalInformationOffice.website#0"]).toBe(
                serviceContact.websiteUrl,
            );
            expect(values["additionalInformationOffice.phone#0"]).toBe(
                serviceContact.phoneNumber,
            );
            expect(values["additionalInformationOffice.fax#0"]).toBe(
                serviceContact.faxNumber,
            );
        });

        it("seeds the settlement as a nomenclature id the picker can resolve", () => {
            // Act
            const { values } = buildBgp001InitialAnswers({
                concedentOrganization: organization,
            });

            // Assert
            expect(
                values["additionalInformationOffice.address.settlement#0"],
            ).not.toBe(organization.cityName);
        });

        it("leaves the additional-information office unseeded when the concedent has no service contact", () => {
            // Act
            const { values } = buildBgp001InitialAnswers({
                concedentOrganization: { name: organization.name },
            });

            // Assert
            expect(
                values["additionalInformationOffice.name#0"],
            ).toBeUndefined();
            expect(
                values["additionalInformationOffice.address.settlement#0"],
            ).toBeUndefined();
        });

        it("skips a blank concedent field rather than seeding an empty answer", () => {
            // Act
            const { values } = buildBgp001InitialAnswers({
                concedentOrganization: { name: organization.name },
            });

            // Assert
            expect(values["grantor.email#0"]).toBeUndefined();
        });

        it("materializes no repeatable rows", () => {
            // Act
            const { repeatableInstances } = buildBgp001InitialAnswers({});

            // Assert
            expect(repeatableInstances).toEqual({});
        });
    });
});

describe("buildBgp001ReadOnlyNodeKeys", () => {
    describe("success", () => {
        it("covers every node the app owns, once each", () => {
            // Act
            const readOnlyNodeKeys = buildBgp001ReadOnlyNodeKeys();

            // Assert
            expect(readOnlyNodeKeys).toContain(
                "grantor.address.streetAddress#0",
            );
            expect(readOnlyNodeKeys).toContain(
                "reviewInformation.reviewBody.email#0",
            );
            expect(readOnlyNodeKeys).toContain(
                "reviewInformation.appealDeadline#0",
            );
            expect(new Set(readOnlyNodeKeys).size).toBe(
                readOnlyNodeKeys.length,
            );
        });

        it("locks the additional-information office name, which the concedent profile owns", () => {
            // Act
            const readOnlyNodeKeys = buildBgp001ReadOnlyNodeKeys();

            // Assert
            expect(readOnlyNodeKeys).toContain(
                "additionalInformationOffice.name#0",
            );
        });

        it("leaves the merely prefilled office address editable", () => {
            // Act
            const readOnlyNodeKeys = buildBgp001ReadOnlyNodeKeys();

            // Assert
            expect(readOnlyNodeKeys).not.toContain(
                "additionalInformationOffice.address.streetAddress#0",
            );
            expect(readOnlyNodeKeys).not.toContain(
                "additionalInformationOffice.email#0",
            );
        });

        // The generated definition locks it as a bound node instead; this list is
        // only what the concedent profile owns.
        it("leaves the grantor type out, since it is no longer profile-managed", () => {
            // Act
            const readOnlyNodeKeys = buildBgp001ReadOnlyNodeKeys();

            // Assert
            expect(readOnlyNodeKeys).not.toContain("grantor.type#0");
        });
    });
});
