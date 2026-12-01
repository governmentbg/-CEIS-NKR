import { describe, expect, it } from "vitest";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { nutsCodes, settlements } from "@/building-blocks/domain/nomenclatures";
import { expectSuccessResult } from "@/tests/default-assertions";
import { getConcedentPublicationProfile } from "../../application/get-concedent-publication-profile/get-concedent-publication-profile";
import { updateConcedentAction } from "../../application/update-concedent/update-concedent.action";
import { ConcedentContactDetailsType } from "../../domain/concedent-contact-details-type";
import {
    buildContactDetailsInput,
    createConcedent,
    validAddress,
    validEmail,
    validNutsCode,
    validPhoneNumber,
    validPostCode,
    validServiceName,
    validSettlementId,
    validWebsiteUrl,
} from "./concedent-initial-data-factory";

describe("getConcedentPublicationProfile", () => {
    describe("success", () => {
        it("returns the main fields from the concedent contact details and the service block from the service contact details", async () => {
            // Arrange
            const organizationName = "PubProfile Riverside Municipality";
            const serviceRowPostCode = "9999";
            const serviceRowEmail = "service-row@example.test";
            const serviceRowPhoneNumber = "+359888777666";
            const serviceRowNutsCode = nutsCodes.all[1].id;
            const serviceRowAddress = "2 Service Street";
            const serviceRowWebsiteUrl = "https://service-row.example.test";
            const { concedentId, organizationId } = await createConcedent({
                organizationName,
                concedentName: "PubProfile Riverside Roads Concedent",
                signInAsConcedent: true,
            });
            const updateResult = await updateConcedentAction({
                concedentId,
                contactDetails: [
                    buildContactDetailsInput(
                        ConcedentContactDetailsType.Concedent,
                    ),
                    {
                        ...buildContactDetailsInput(
                            ConcedentContactDetailsType.Service,
                        ),
                        nutsCode: serviceRowNutsCode,
                        postCode: serviceRowPostCode,
                        address: serviceRowAddress,
                        email: serviceRowEmail,
                        websiteUrl: serviceRowWebsiteUrl,
                        phoneNumber: serviceRowPhoneNumber,
                    },
                ],
            });
            expectSuccessResult(updateResult);

            // Act
            const profile =
                await getConcedentPublicationProfile(organizationId);

            // Assert
            expect(profile).not.toBeNull();
            expect(profile?.organizationName).toBe(organizationName);
            expect(profile?.settlementName).toBe(
                settlements.getById(validSettlementId)?.name,
            );
            expect(profile?.concedentType).toBe(ConcedentType.Municipal);
            expect(profile?.nutsCode).toBe(validNutsCode);
            expect(profile?.postCode).toBe(validPostCode);
            expect(profile?.streetAddress).toBe(validAddress);
            expect(profile?.email).toBe(validEmail);
            expect(profile?.websiteUrl).toBe(validWebsiteUrl);
            expect(profile?.phoneNumber).toBe(validPhoneNumber);
            expect(profile?.faxNumber).toBeNull();
            expect(profile?.serviceContact.serviceName).toBe(validServiceName);
            expect(profile?.serviceContact.settlementId).toBe(
                validSettlementId,
            );
            expect(profile?.serviceContact.nutsCode).toBe(serviceRowNutsCode);
            expect(profile?.serviceContact.postCode).toBe(serviceRowPostCode);
            expect(profile?.serviceContact.streetAddress).toBe(
                serviceRowAddress,
            );
            expect(profile?.serviceContact.email).toBe(serviceRowEmail);
            expect(profile?.serviceContact.websiteUrl).toBe(
                serviceRowWebsiteUrl,
            );
            expect(profile?.serviceContact.phoneNumber).toBe(
                serviceRowPhoneNumber,
            );
            expect(profile?.serviceContact.faxNumber).toBeNull();
        });

        it("returns null contact fields for a concedent without filled contact details", async () => {
            // Arrange
            const organizationName = "PubProfile Hillcrest Municipality";
            const { organizationId } = await createConcedent({
                organizationName,
                concedentName: "PubProfile Hillcrest Roads Concedent",
            });

            // Act
            const profile =
                await getConcedentPublicationProfile(organizationId);

            // Assert
            expect(profile).not.toBeNull();
            expect(profile?.organizationName).toBe(organizationName);
            expect(profile?.concedentType).toBe(ConcedentType.Municipal);
            expect(profile?.settlementName).toBeNull();
            expect(profile?.nutsCode).toBeNull();
            expect(profile?.postCode).toBeNull();
            expect(profile?.streetAddress).toBeNull();
            expect(profile?.email).toBeNull();
            expect(profile?.websiteUrl).toBeNull();
            expect(profile?.phoneNumber).toBeNull();
            expect(profile?.faxNumber).toBeNull();
            expect(profile?.serviceContact.serviceName).toBeNull();
            expect(profile?.serviceContact.settlementId).toBeNull();
            expect(profile?.serviceContact.nutsCode).toBeNull();
            expect(profile?.serviceContact.postCode).toBeNull();
            expect(profile?.serviceContact.streetAddress).toBeNull();
            expect(profile?.serviceContact.email).toBeNull();
            expect(profile?.serviceContact.websiteUrl).toBeNull();
            expect(profile?.serviceContact.phoneNumber).toBeNull();
            expect(profile?.serviceContact.faxNumber).toBeNull();
        });

        it("returns null for an organization without a concedent", async () => {
            // Arrange
            const missingOrganizationId =
                "00000000-0000-7000-8000-000000000000";

            // Act
            const profile = await getConcedentPublicationProfile(
                missingOrganizationId,
            );

            // Assert
            expect(profile).toBeNull();
        });
    });
});
