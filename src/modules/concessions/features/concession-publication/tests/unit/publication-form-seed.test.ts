import { describe, expect, it } from "vitest";

import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import type { ConcedentPublicationProfile } from "@/modules/core/contract";
import {
    toConcedentOrganizationSeedData,
    toPublicationFormSeed,
} from "../../application/publication-form-seed";
import { buildConcedentProfile } from "./concession-publication-fixtures";

const populatedProfile: ConcedentPublicationProfile = {
    organizationName: "Община Пловдив",
    concedentType: ConcedentType.Municipal,
    settlementName: "Пловдив",
    nutsCode: "BG421",
    postCode: "4000",
    streetAddress: "пл. Съединение 1",
    email: "office@plovdiv.example",
    websiteUrl: "https://plovdiv.example",
    phoneNumber: "+35932000000",
    faxNumber: "+35932000001",
    serviceContact: {
        serviceName: "Отдел Концесии",
        settlementId: "settlement-7",
        nutsCode: "BG422",
        postCode: "4001",
        streetAddress: "ул. Централна 2",
        email: "concessions@plovdiv.example",
        websiteUrl: "https://concessions.plovdiv.example",
        phoneNumber: "+35932000002",
        faxNumber: "+35932000003",
    },
};

const emptyProfile = buildConcedentProfile();

describe("toConcedentOrganizationSeedData", () => {
    describe("success", () => {
        it("maps every populated profile field onto the seed", () => {
            // Arrange
            const profile = populatedProfile;

            // Act
            const seed = toConcedentOrganizationSeedData(profile);

            // Assert
            expect(seed).toEqual({
                name: populatedProfile.organizationName,
                cityName: populatedProfile.settlementName,
                nutsCode: populatedProfile.nutsCode,
                postCode: populatedProfile.postCode,
                streetAddress: populatedProfile.streetAddress,
                email: populatedProfile.email,
                websiteUrl: populatedProfile.websiteUrl,
                phoneNumber: populatedProfile.phoneNumber,
                faxNumber: populatedProfile.faxNumber,
                touchPoint: populatedProfile.serviceContact,
            });
        });

        it("maps nullable profile fields to undefined so the seed omits them", () => {
            // Arrange
            const profile = emptyProfile;

            // Act
            const seed = toConcedentOrganizationSeedData(profile);

            // Assert
            expect(seed).toEqual({
                name: emptyProfile.organizationName,
                cityName: undefined,
                nutsCode: undefined,
                postCode: undefined,
                streetAddress: undefined,
                email: undefined,
                websiteUrl: undefined,
                phoneNumber: undefined,
                faxNumber: undefined,
                touchPoint: {
                    serviceName: undefined,
                    settlementId: undefined,
                    nutsCode: undefined,
                    postCode: undefined,
                    streetAddress: undefined,
                    email: undefined,
                    websiteUrl: undefined,
                    phoneNumber: undefined,
                    faxNumber: undefined,
                },
            });
        });
    });
});

describe("toPublicationFormSeed", () => {
    describe("success", () => {
        it("returns an empty seed when no concedent profile exists", () => {
            // Arrange
            const profile = null;

            // Act
            const seed = toPublicationFormSeed(profile);

            // Assert
            expect(seed).toEqual({});
        });

        it("wraps the mapped organization seed when a profile exists", () => {
            // Arrange
            const profile = populatedProfile;

            // Act
            const seed = toPublicationFormSeed(profile);

            // Assert
            expect(seed).toEqual({
                concedentOrganization: toConcedentOrganizationSeedData(profile),
            });
        });
    });
});
