import { describe, expect, it } from "vitest";

import { ConcedentContactDetailsType } from "../../../../domain/concedent-contact-details-type";
import {
    type AddressValue,
    emptyAddressValue,
    getMissingRequiredAddressIssues,
    remapContactDetailsIssuePaths,
    toAddressValue,
    toContactItem,
} from "../../address-value";

const filledAddress: AddressValue = {
    districtId: "district-1",
    municipalityId: "municipality-1",
    settlementId: "settlement-1",
    nutsCode: "BG411",
    postCode: "1000",
    address: "1 Central Square",
    email: "office@example.test",
    websiteUrl: "https://example.test",
    phoneNumber: "+359888123456",
    faxNumber: "+359888654321",
    serviceName: "Citizen Service Desk",
};

describe("toContactItem", () => {
    describe("success", () => {
        it("carries the type and every field for a service section", () => {
            // Arrange
            const type = ConcedentContactDetailsType.Service;

            // Act
            const item = toContactItem(type, filledAddress);

            // Assert
            expect(item).toEqual({
                type,
                districtId: filledAddress.districtId,
                municipalityId: filledAddress.municipalityId,
                settlementId: filledAddress.settlementId,
                nutsCode: filledAddress.nutsCode,
                postCode: filledAddress.postCode,
                address: filledAddress.address,
                email: filledAddress.email,
                websiteUrl: filledAddress.websiteUrl,
                phoneNumber: filledAddress.phoneNumber,
                faxNumber: filledAddress.faxNumber,
                serviceName: filledAddress.serviceName,
            });
        });

        it("collapses empty optional fax and service name to null", () => {
            // Arrange
            const value: AddressValue = {
                ...filledAddress,
                faxNumber: "",
                serviceName: "",
            };

            // Act
            const item = toContactItem(
                ConcedentContactDetailsType.Concedent,
                value,
            );

            // Assert
            expect(item.faxNumber).toBeNull();
            expect(item.serviceName).toBeNull();
        });
    });
});

describe("toAddressValue", () => {
    describe("success", () => {
        it("returns an empty value when there is no contact-details row", () => {
            // Act
            const value = toAddressValue(null);

            // Assert
            expect(value).toEqual(emptyAddressValue);
        });

        it("maps null contact-details fields to empty strings", () => {
            // Arrange
            const contact = {
                type: ConcedentContactDetailsType.Concedent,
                districtId: "district-1",
                municipalityId: null,
                settlementId: null,
                nutsCode: null,
                postCode: null,
                address: null,
                email: null,
                websiteUrl: null,
                phoneNumber: null,
                faxNumber: null,
                serviceName: null,
            };

            // Act
            const value = toAddressValue(contact);

            // Assert
            expect(value.districtId).toBe("district-1");
            expect(value.municipalityId).toBe("");
            expect(value.address).toBe("");
            expect(value.serviceName).toBe("");
        });

        it("maps a null district to an empty string", () => {
            // Arrange
            const contact = {
                type: ConcedentContactDetailsType.Service,
                districtId: null,
            } as never;

            // Act
            const value = toAddressValue(contact);

            // Assert
            expect(value.districtId).toBe("");
        });
    });
});

describe("remapContactDetailsIssuePaths", () => {
    describe("success", () => {
        it("returns the error unchanged when it carries no issues", () => {
            // Arrange
            const error = {
                kind: "validation",
                messageKeyword: "invalid",
            } as never;

            // Act
            const remapped = remapContactDetailsIssuePaths(error);

            // Assert
            expect(remapped).toBe(error);
        });

        it("maps each contact-details issue to the form field of its section", () => {
            // Arrange
            const error = {
                kind: "validation",
                messageKeyword: "invalid",
                issues: [
                    {
                        path: ["contactDetails", 0, "email"],
                        messageKeyword: "invalid",
                    },
                    {
                        path: ["contactDetails", 1, "address"],
                        messageKeyword: "required",
                    },
                ],
            } as never;

            // Act
            const remapped = remapContactDetailsIssuePaths(error);

            // Assert
            expect(remapped.issues?.map((issue) => issue.path)).toEqual([
                ["concedent.email"],
                ["service.address"],
            ]);
        });

        it("keeps issues whose path does not name a contact-details field of a known section", () => {
            // Arrange
            const issues = [
                { path: ["concedentName"], messageKeyword: "required" },
                {
                    path: ["contactDetails", "x", "email"],
                    messageKeyword: "invalid",
                },
                { path: ["contactDetails", 0], messageKeyword: "invalid" },
                {
                    path: ["contactDetails", 2, "email"],
                    messageKeyword: "invalid",
                },
            ];
            const error = {
                kind: "validation",
                messageKeyword: "invalid",
                issues,
            } as never;

            // Act
            const remapped = remapContactDetailsIssuePaths(error);

            // Assert
            expect(remapped.issues).toEqual(issues);
        });
    });
});

describe("getMissingRequiredAddressIssues", () => {
    describe("success", () => {
        it("returns no issues when every required field is filled", () => {
            // Act
            const issues = getMissingRequiredAddressIssues(
                "service",
                filledAddress,
                true,
            );

            // Assert
            expect(issues).toEqual([]);
        });

        it("flags each empty required field with its prefixed path", () => {
            // Act
            const issues = getMissingRequiredAddressIssues(
                "concedent",
                emptyAddressValue,
                false,
            );

            // Assert: all required fields flagged, fax + serviceName excluded.
            const paths = issues.map((issue) => issue.path[0]);
            expect(paths).toEqual([
                "concedent.districtId",
                "concedent.municipalityId",
                "concedent.settlementId",
                "concedent.nutsCode",
                "concedent.postCode",
                "concedent.address",
                "concedent.email",
                "concedent.websiteUrl",
                "concedent.phoneNumber",
            ]);
        });

        it("does not require fax, but requires service name only for service", () => {
            // Arrange: everything filled except fax and service name.
            const value: AddressValue = {
                ...filledAddress,
                faxNumber: "",
                serviceName: "",
            };

            // Act
            const concedentIssues = getMissingRequiredAddressIssues(
                "concedent",
                value,
                false,
            );
            const serviceIssues = getMissingRequiredAddressIssues(
                "service",
                value,
                true,
            );

            // Assert
            expect(concedentIssues).toEqual([]);
            expect(serviceIssues.map((issue) => issue.path[0])).toEqual([
                "service.serviceName",
            ]);
        });
    });
});
