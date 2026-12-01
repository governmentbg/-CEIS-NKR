import { describe, expect, it } from "vitest";

import type { ConcedentPublicationProfile } from "@/modules/core/contract";
import {
    toConcedentOrganizationSeedData,
    toPublicationFormSeed,
} from "../../application/publication-form-seed";

const fullProfile = {
    organizationName: "Municipality of Burgas",
    settlementName: "Burgas",
    nutsCode: "BG341",
    postCode: "8000",
    streetAddress: "1 Central Square",
    email: "office@burgas.example",
    websiteUrl: "https://burgas.example",
    phoneNumber: "+359 56 000 000",
    faxNumber: "+359 56 000 001",
    serviceContact: {
        serviceName: "Concessions desk",
        settlementId: "BG-SET-1",
        nutsCode: "BG341",
        postCode: "8000",
        streetAddress: "2 Central Square",
        email: "desk@burgas.example",
        websiteUrl: "https://desk.burgas.example",
        phoneNumber: "+359 56 000 002",
        faxNumber: "+359 56 000 003",
    },
} as unknown as ConcedentPublicationProfile;

const sparseProfile = {
    organizationName: "Municipality of Sofia",
    settlementName: null,
    nutsCode: null,
    postCode: null,
    streetAddress: null,
    email: null,
    websiteUrl: null,
    phoneNumber: null,
    faxNumber: null,
    serviceContact: {
        serviceName: null,
        settlementId: null,
        nutsCode: null,
        postCode: null,
        streetAddress: null,
        email: null,
        websiteUrl: null,
        phoneNumber: null,
        faxNumber: null,
    },
} as unknown as ConcedentPublicationProfile;

describe("toConcedentOrganizationSeedData", () => {
    describe("success", () => {
        it("carries every populated organization and service contact field", () => {
            // Act
            const seed = toConcedentOrganizationSeedData(fullProfile);

            // Assert
            expect(seed).toEqual({
                name: "Municipality of Burgas",
                cityName: "Burgas",
                nutsCode: "BG341",
                postCode: "8000",
                streetAddress: "1 Central Square",
                email: "office@burgas.example",
                websiteUrl: "https://burgas.example",
                phoneNumber: "+359 56 000 000",
                faxNumber: "+359 56 000 001",
                touchPoint: {
                    serviceName: "Concessions desk",
                    settlementId: "BG-SET-1",
                    nutsCode: "BG341",
                    postCode: "8000",
                    streetAddress: "2 Central Square",
                    email: "desk@burgas.example",
                    websiteUrl: "https://desk.burgas.example",
                    phoneNumber: "+359 56 000 002",
                    faxNumber: "+359 56 000 003",
                },
            });
        });

        it("leaves every unpopulated field undefined rather than null", () => {
            // Act
            const seed = toConcedentOrganizationSeedData(sparseProfile);

            // Assert
            expect(seed.name).toBe("Municipality of Sofia");
            expect(seed.cityName).toBeUndefined();
            expect(seed.nutsCode).toBeUndefined();
            expect(seed.faxNumber).toBeUndefined();
            expect(seed.touchPoint).toEqual({
                serviceName: undefined,
                settlementId: undefined,
                nutsCode: undefined,
                postCode: undefined,
                streetAddress: undefined,
                email: undefined,
                websiteUrl: undefined,
                phoneNumber: undefined,
                faxNumber: undefined,
            });
        });
    });
});

describe("toPublicationFormSeed", () => {
    describe("success", () => {
        it("seeds the concedent organization from the profile", () => {
            // Act
            const seed = toPublicationFormSeed(fullProfile);

            // Assert
            expect(seed).toEqual({
                concedentOrganization:
                    toConcedentOrganizationSeedData(fullProfile),
            });
        });

        it("returns an empty seed when the concedent has no publication profile", () => {
            // Act
            const seed = toPublicationFormSeed(null);

            // Assert
            expect(seed).toEqual({});
        });
    });
});
