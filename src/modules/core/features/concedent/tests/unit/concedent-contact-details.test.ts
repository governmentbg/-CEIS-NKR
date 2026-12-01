import { describe, expect, it } from "vitest";

import {
    municipalities,
    nutsCodes,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import {
    ConcedentContactDetails,
    type ConcedentContactDetailsProps,
    ContactDetailsServiceNameMaxLength,
    type UpdateConcedentContactDetailsInput,
} from "../../domain/concedent-contact-details";
import { ConcedentContactDetailsType } from "../../domain/concedent-contact-details-type";

const concedentId = "11111111-1111-7111-8111-111111111111";

// A real, internally consistent location drawn from the nomenclatures: a
// settlement, its municipality, and that municipality's district.
const settlement = settlements.all[0];
const validSettlementId = settlement.id;
const validMunicipalityId = settlement.municipalityId;
const validDistrictId =
    municipalities.getById(validMunicipalityId)?.districtId ?? "";
const validNutsCode = nutsCodes.all[0].id;
// A settlement in a different municipality, to exercise the hierarchy check.
const settlementInOtherMunicipality = settlements.all.find(
    (item) => item.municipalityId !== validMunicipalityId,
);

function buildUpdateInput(
    overrides: Partial<UpdateConcedentContactDetailsInput> = {},
): UpdateConcedentContactDetailsInput {
    return {
        districtId: validDistrictId,
        municipalityId: validMunicipalityId,
        settlementId: validSettlementId,
        nutsCode: validNutsCode,
        postCode: "1000",
        address: "1 Main Street",
        email: "contact@example.test",
        websiteUrl: "https://example.test",
        phoneNumber: "+359888123456",
        faxNumber: null,
        serviceName: null,
        ...overrides,
    };
}

describe("ConcedentContactDetails.create", () => {
    describe("success", () => {
        it.each([
            ConcedentContactDetailsType.Concedent,
            ConcedentContactDetailsType.Service,
        ])(
            "creates a %s record bound to the concedent with all fields empty",
            (type) => {
                // Act
                const contactDetails = ConcedentContactDetails.create(
                    concedentId,
                    type,
                );

                // Assert
                expect(contactDetails.concedentId).toBe(concedentId);
                expect(contactDetails.type).toBe(type);
                expect(contactDetails.districtId).toBeNull();
                expect(contactDetails.municipalityId).toBeNull();
                expect(contactDetails.settlementId).toBeNull();
                expect(contactDetails.nutsCode).toBeNull();
                expect(contactDetails.postCode).toBeNull();
                expect(contactDetails.address).toBeNull();
                expect(contactDetails.email).toBeNull();
                expect(contactDetails.websiteUrl).toBeNull();
                expect(contactDetails.phoneNumber).toBeNull();
                expect(contactDetails.faxNumber).toBeNull();
                expect(contactDetails.serviceName).toBeNull();
            },
        );

        it("generates a unique identifier for each record", () => {
            // Act
            const first = ConcedentContactDetails.create(
                concedentId,
                ConcedentContactDetailsType.Concedent,
            );
            const second = ConcedentContactDetails.create(
                concedentId,
                ConcedentContactDetailsType.Service,
            );

            // Assert
            expect(first.id).not.toBe(second.id);
        });
    });
});

describe("ConcedentContactDetails.update", () => {
    describe("success", () => {
        it("trims and stores every field, keeps the fax number, and clears the service name for a non-service record", () => {
            // Arrange
            const address = "1 Main Street";
            const faxNumber = "+359888987654";
            const contactDetails = ConcedentContactDetails.create(
                concedentId,
                ConcedentContactDetailsType.Concedent,
            );
            const input = buildUpdateInput({
                address: `  ${address}  `,
                faxNumber,
                // Provided but must be discarded for a non-service record.
                serviceName: "Should Be Ignored",
            });

            // Act
            const result = contactDetails.update(input);

            // Assert
            expectSuccessResult(result);
            expect(contactDetails.districtId).toBe(validDistrictId);
            expect(contactDetails.municipalityId).toBe(validMunicipalityId);
            expect(contactDetails.settlementId).toBe(validSettlementId);
            expect(contactDetails.nutsCode).toBe(validNutsCode);
            expect(contactDetails.postCode).toBe(input.postCode);
            expect(contactDetails.address).toBe(address);
            expect(contactDetails.email).toBe(input.email);
            expect(contactDetails.websiteUrl).toBe(input.websiteUrl);
            expect(contactDetails.phoneNumber).toBe(input.phoneNumber);
            expect(contactDetails.faxNumber).toBe(faxNumber);
            expect(contactDetails.serviceName).toBeNull();
        });

        it("stores the service name and clears an empty fax number for a service record", () => {
            // Arrange
            const serviceName = "Road Maintenance Service";
            const contactDetails = ConcedentContactDetails.create(
                concedentId,
                ConcedentContactDetailsType.Service,
            );
            const input = buildUpdateInput({ serviceName, faxNumber: null });

            // Act
            const result = contactDetails.update(input);

            // Assert
            expectSuccessResult(result);
            expect(contactDetails.serviceName).toBe(serviceName);
            expect(contactDetails.faxNumber).toBeNull();
        });

        it("stores a service name longer than 50 characters", () => {
            // Arrange
            const serviceName =
                "Дирекция „Концесии и обществени поръчки“ към Министерството на регионалното развитие";
            const contactDetails = ConcedentContactDetails.create(
                concedentId,
                ConcedentContactDetailsType.Service,
            );

            // Act
            const result = contactDetails.update(
                buildUpdateInput({ serviceName }),
            );

            // Assert
            expectSuccessResult(result);
            expect(contactDetails.serviceName).toBe(serviceName);
        });
    });

    describe("failure", () => {
        function update(
            overrides: Partial<UpdateConcedentContactDetailsInput>,
            type: ConcedentContactDetailsType = ConcedentContactDetailsType.Concedent,
        ) {
            return ConcedentContactDetails.create(concedentId, type).update(
                buildUpdateInput(overrides),
            );
        }

        it("rejects an empty district", () => {
            // Act
            const result = update({ districtId: "   " });

            // Assert
            expectFailureResult(result, { issuePaths: [["districtId"]] });
        });

        it("rejects an empty municipality", () => {
            // Act
            const result = update({ municipalityId: "   " });

            // Assert
            expectFailureResult(result, { issuePaths: [["municipalityId"]] });
        });

        it("rejects a settlement that is not a valid identifier", () => {
            // Act
            const result = update({ settlementId: "not-a-uuid" });

            // Assert
            expectFailureResult(result, { issuePaths: [["settlementId"]] });
        });

        it("rejects a settlement that does not belong to the municipality", () => {
            // Arrange
            expect(settlementInOtherMunicipality).toBeDefined();

            // Act
            const result = update({
                settlementId: settlementInOtherMunicipality?.id ?? "",
            });

            // Assert
            expectFailureResult(result, { issuePaths: [["settlementId"]] });
        });

        it("rejects an empty nuts code", () => {
            // Act
            const result = update({ nutsCode: "   " });

            // Assert
            expectFailureResult(result, { issuePaths: [["nutsCode"]] });
        });

        it("rejects a post code that is not four digits", () => {
            // Act
            const result = update({ postCode: "12" });

            // Assert
            expectFailureResult(result, { issuePaths: [["postCode"]] });
        });

        it("rejects an empty address", () => {
            // Act
            const result = update({ address: "   " });

            // Assert
            expectFailureResult(result, { issuePaths: [["address"]] });
        });

        it("rejects an invalid email", () => {
            // Act
            const result = update({ email: "not-an-email" });

            // Assert
            expectFailureResult(result, { issuePaths: [["email"]] });
        });

        it("rejects an invalid website url", () => {
            // Act
            const result = update({ websiteUrl: "not a valid url" });

            // Assert
            expectFailureResult(result, { issuePaths: [["websiteUrl"]] });
        });

        it("rejects a website url without a scheme or www prefix", () => {
            // Act
            const result = update({ websiteUrl: "example.test" });

            // Assert
            expectFailureResult(result, { issuePaths: [["websiteUrl"]] });
        });

        it("rejects a website url longer than the maximum length", () => {
            // Arrange
            const websiteUrl = `https://example.test/${"a".repeat(400)}`;

            // Act
            const result = update({ websiteUrl });

            // Assert
            expectFailureResult(result, { issuePaths: [["websiteUrl"]] });
        });

        it("accepts a website url with a www prefix", () => {
            // Act
            const result = update({ websiteUrl: "www.example.test" });

            // Assert
            expectSuccessResult(result);
        });

        it("accepts a website url with a non-http scheme", () => {
            // Act
            const result = update({ websiteUrl: "ftp://files.example.test" });

            // Assert
            expectSuccessResult(result);
        });

        it("rejects an invalid phone number", () => {
            // Act
            const result = update({ phoneNumber: "abc" });

            // Assert
            expectFailureResult(result, { issuePaths: [["phoneNumber"]] });
        });

        it("rejects an invalid fax number when one is provided", () => {
            // Act
            const result = update({ faxNumber: "abc" });

            // Assert
            expectFailureResult(result, { issuePaths: [["faxNumber"]] });
        });

        it("rejects a missing service name for a service record", () => {
            // Act
            const result = update(
                { serviceName: "   " },
                ConcedentContactDetailsType.Service,
            );

            // Assert
            expectFailureResult(result, { issuePaths: [["serviceName"]] });
        });

        it("rejects a service name longer than the maximum length", () => {
            // Act
            const result = update(
                {
                    serviceName: "x".repeat(
                        ContactDetailsServiceNameMaxLength + 1,
                    ),
                },
                ConcedentContactDetailsType.Service,
            );

            // Assert
            expectFailureResult(result, { issuePaths: [["serviceName"]] });
        });
    });
});

describe("ConcedentContactDetails.isValid", () => {
    function buildProps(
        type: ConcedentContactDetailsType,
        overrides: Partial<ConcedentContactDetailsProps> = {},
    ): ConcedentContactDetailsProps {
        return {
            id: "22222222-2222-7222-8222-222222222222",
            concedentId,
            type,
            districtId: validDistrictId,
            municipalityId: validMunicipalityId,
            settlementId: validSettlementId,
            nutsCode: validNutsCode,
            postCode: "1000",
            address: "1 Main Street",
            email: "contact@example.test",
            websiteUrl: "https://example.test",
            phoneNumber: "+359888123456",
            faxNumber: null,
            serviceName:
                type === ConcedentContactDetailsType.Service
                    ? "Road Maintenance Service"
                    : null,
            ...overrides,
        };
    }

    describe("success", () => {
        it.each([
            ConcedentContactDetailsType.Concedent,
            ConcedentContactDetailsType.Service,
        ])("returns true for a %s record after a valid update", (type) => {
            // Arrange
            const contactDetails = ConcedentContactDetails.create(
                concedentId,
                type,
            );
            expectSuccessResult(
                contactDetails.update(
                    buildUpdateInput({
                        serviceName:
                            type === ConcedentContactDetailsType.Service
                                ? "Road Maintenance Service"
                                : null,
                    }),
                ),
            );

            // Act / Assert
            expect(contactDetails.isValid()).toBe(true);
        });

        it.each([
            ConcedentContactDetailsType.Concedent,
            ConcedentContactDetailsType.Service,
        ])("returns false for a freshly created %s record", (type) => {
            // Arrange
            const contactDetails = ConcedentContactDetails.create(
                concedentId,
                type,
            );

            // Act / Assert
            expect(contactDetails.isValid()).toBe(false);
        });

        it("returns false for a reconstituted service record without a service name", () => {
            // Arrange
            const contactDetails = new ConcedentContactDetails(
                buildProps(ConcedentContactDetailsType.Service, {
                    serviceName: null,
                }),
            );

            // Act / Assert
            expect(contactDetails.isValid()).toBe(false);
        });

        it("returns true for a reconstituted concedent record without a service name", () => {
            // Arrange
            const contactDetails = new ConcedentContactDetails(
                buildProps(ConcedentContactDetailsType.Concedent, {
                    serviceName: null,
                }),
            );

            // Act / Assert
            expect(contactDetails.isValid()).toBe(true);
        });

        it("returns false for a reconstituted record with an invalid persisted email", () => {
            // Arrange
            const contactDetails = new ConcedentContactDetails(
                buildProps(ConcedentContactDetailsType.Concedent, {
                    email: "not-an-email",
                }),
            );

            // Act / Assert
            expect(contactDetails.isValid()).toBe(false);
        });

        it("returns false for a reconstituted record whose settlement is not in the municipality", () => {
            // Arrange
            expect(settlementInOtherMunicipality).toBeDefined();
            const contactDetails = new ConcedentContactDetails(
                buildProps(ConcedentContactDetailsType.Concedent, {
                    settlementId: settlementInOtherMunicipality?.id ?? "",
                }),
            );

            // Act / Assert
            expect(contactDetails.isValid()).toBe(false);
        });
    });
});
