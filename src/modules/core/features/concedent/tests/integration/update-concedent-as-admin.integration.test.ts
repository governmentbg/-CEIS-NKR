import { describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { capturedDomainEvents } from "@/tests/integration/context";
import { signInAsSeededSystemAdministrator } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { organizationReadOnlyRepository } from "../../../organization";
import { updateConcedentAsAdminAction } from "../../application/update-concedent-as-admin/update-concedent-as-admin.action";
import { ConcedentContactDetailsType } from "../../domain/concedent-contact-details-type";
import { ConcedentUpdatedEvent } from "../../domain/domain-events";
import { concedentReadOnlyRepository } from "../../infrastructure/concedent-read-only-repository";
import {
    buildContactDetailsInput,
    createConcedent,
    validAddress,
    validDistrictId,
    validEmail,
    validMunicipalityId,
    validNutsCode,
    validPhoneNumber,
    validPostCode,
    validServiceName,
    validSettlementId,
    validWebsiteUrl,
} from "./concedent-initial-data-factory";
import { concedentTestingRepository } from "./concedent-testing-repository";

describe("updateConcedentAsAdminAction", () => {
    describe("success", () => {
        it("updates both names and every contact-details field as a system administrator", async () => {
            // Arrange
            const originalOrganizationName = "Northshore Municipality";
            const { concedentId, organizationId } = await createConcedent({
                organizationName: originalOrganizationName,
                concedentName: "Northshore Roads Concedent",
            });
            await signInAsSeededSystemAdministrator();
            const updatedOrganizationName = "Northshore City";
            const updatedConcedentName = "Northshore Transport Concedent";

            // Act
            const result = await updateConcedentAsAdminAction({
                concedentId,
                organizationName: updatedOrganizationName,
                concedentName: updatedConcedentName,
                contactDetails: [
                    buildContactDetailsInput(
                        ConcedentContactDetailsType.Concedent,
                    ),
                    buildContactDetailsInput(
                        ConcedentContactDetailsType.Service,
                    ),
                ],
            });

            // Assert
            expectSuccessResult(result);

            const persisted =
                await concedentTestingRepository.findById(concedentId);
            expect(persisted?.organizationName).toBe(updatedOrganizationName);
            expect(persisted?.concedentName).toBe(updatedConcedentName);
            expect(
                capturedDomainEvents.some(
                    (event) => event.type === ConcedentUpdatedEvent.type,
                ),
            ).toBe(true);

            // The organization name is a real rename, not just the concedent's
            // mirror: the actual `Organization` entity and its history update
            // atomically alongside the concedent.
            const organizationProfile =
                await organizationReadOnlyRepository.findProfileById(
                    organizationId,
                );
            expect(organizationProfile?.name).toBe(updatedOrganizationName);
            expect(organizationProfile?.nameHistory).toHaveLength(2);
            expect(organizationProfile?.nameHistory[0]).toMatchObject({
                name: updatedOrganizationName,
                toDate: null,
            });
            expect(organizationProfile?.nameHistory[1]?.name).toBe(
                originalOrganizationName,
            );

            const persistedContactDetails =
                await concedentTestingRepository.findContactDetailsByConcedentId(
                    concedentId,
                );
            const concedentDetails = persistedContactDetails.find(
                (details) =>
                    details.type === ConcedentContactDetailsType.Concedent,
            );
            const serviceDetails = persistedContactDetails.find(
                (details) =>
                    details.type === ConcedentContactDetailsType.Service,
            );

            for (const details of persistedContactDetails) {
                expect(details.districtId).toBe(validDistrictId);
                expect(details.municipalityId).toBe(validMunicipalityId);
                expect(details.settlementId).toBe(validSettlementId);
                expect(details.nutsCode).toBe(validNutsCode);
                expect(details.postCode).toBe(validPostCode);
                expect(details.address).toBe(validAddress);
                expect(details.email).toBe(validEmail);
                expect(details.websiteUrl).toBe(validWebsiteUrl);
                expect(details.phoneNumber).toBe(validPhoneNumber);
                expect(details.faxNumber).toBeNull();
            }
            expect(concedentDetails?.serviceName).toBeNull();
            expect(serviceDetails?.serviceName).toBe(validServiceName);
        });

        it("leaves the organization untouched when only the concedent name changes", async () => {
            // Arrange
            const organizationName = uniqueName("Fairhaven Municipality");
            const { concedentId, organizationId } = await createConcedent({
                organizationName,
                concedentName: uniqueName("Fairhaven Roads Concedent"),
            });
            await signInAsSeededSystemAdministrator();

            // Act
            const result = await updateConcedentAsAdminAction({
                concedentId,
                organizationName,
                concedentName: uniqueName("Fairhaven Transport Concedent"),
                contactDetails: [
                    buildContactDetailsInput(
                        ConcedentContactDetailsType.Concedent,
                    ),
                    buildContactDetailsInput(
                        ConcedentContactDetailsType.Service,
                    ),
                ],
            });

            // Assert
            expectSuccessResult(result);

            const organizationProfile =
                await organizationReadOnlyRepository.findProfileById(
                    organizationId,
                );
            expect(organizationProfile?.name).toBe(organizationName);
            expect(organizationProfile?.nameHistory).toHaveLength(1);
        });

        it("keeps both name histories correctly chained across two separate renames", async () => {
            // Arrange: each admin save reloads the concedent (and, when the
            // organization name changes, the organization) fresh from the
            // database — exercising the persist/reconstitute round-trip
            // twice in a row is what catches ordering bugs a single rename
            // can't (a one-entry array reads the same forwards or backwards).
            const firstOrganizationName = uniqueName("Elmgrove Municipality");
            const secondOrganizationName = uniqueName("Elmgrove City");
            const thirdOrganizationName = uniqueName("Elmgrove Metro");
            const firstConcedentName = uniqueName("Elmgrove Roads Concedent");
            const secondConcedentName = uniqueName(
                "Elmgrove Transport Authority",
            );
            const thirdConcedentName = uniqueName(
                "Elmgrove Mobility Authority",
            );
            const { concedentId, organizationId } = await createConcedent({
                organizationName: firstOrganizationName,
                concedentName: firstConcedentName,
            });
            await signInAsSeededSystemAdministrator();
            const contactDetails = [
                buildContactDetailsInput(ConcedentContactDetailsType.Concedent),
                buildContactDetailsInput(ConcedentContactDetailsType.Service),
            ];

            // Act
            const firstRename = await updateConcedentAsAdminAction({
                concedentId,
                organizationName: secondOrganizationName,
                concedentName: secondConcedentName,
                contactDetails,
            });
            expectSuccessResult(firstRename);
            const secondRename = await updateConcedentAsAdminAction({
                concedentId,
                organizationName: thirdOrganizationName,
                concedentName: thirdConcedentName,
                contactDetails,
            });
            expectSuccessResult(secondRename);

            // Assert
            const organizationProfile =
                await organizationReadOnlyRepository.findProfileById(
                    organizationId,
                );
            expect(organizationProfile?.name).toBe(thirdOrganizationName);
            expect(organizationProfile?.nameHistory).toEqual([
                expect.objectContaining({
                    name: thirdOrganizationName,
                    toDate: null,
                }),
                expect.objectContaining({ name: secondOrganizationName }),
                expect.objectContaining({ name: firstOrganizationName }),
            ]);
            // The chain must be continuous: each entry's `fromDate` equals
            // the next-older entry's `toDate`.
            expect(organizationProfile?.nameHistory[0]?.fromDate).toEqual(
                organizationProfile?.nameHistory[1]?.toDate,
            );
            expect(organizationProfile?.nameHistory[1]?.fromDate).toEqual(
                organizationProfile?.nameHistory[2]?.toDate,
            );

            const concedentProfile =
                await concedentReadOnlyRepository.findProfileById(concedentId);
            expect(concedentProfile?.concedentName).toBe(thirdConcedentName);
            expect(concedentProfile?.concedentNameHistory).toEqual([
                expect.objectContaining({
                    name: thirdConcedentName,
                    toDate: null,
                }),
                expect.objectContaining({ name: secondConcedentName }),
                expect.objectContaining({ name: firstConcedentName }),
            ]);
            expect(concedentProfile?.concedentNameHistory[0]?.fromDate).toEqual(
                concedentProfile?.concedentNameHistory[1]?.toDate,
            );
            expect(concedentProfile?.concedentNameHistory[1]?.fromDate).toEqual(
                concedentProfile?.concedentNameHistory[2]?.toDate,
            );
        });
    });

    describe("failure", () => {
        it("rejects an empty organization name without changing the concedent", async () => {
            // Arrange
            const { concedentId } = await createConcedent({
                organizationName: "Westbrook Municipality",
                concedentName: "Westbrook Roads Concedent",
            });
            await signInAsSeededSystemAdministrator();

            // Act
            const result = await updateConcedentAsAdminAction({
                concedentId,
                organizationName: "   ",
                concedentName: "Westbrook Transport Concedent",
                contactDetails: [],
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["organizationName"]],
            });
            const persisted =
                await concedentTestingRepository.findById(concedentId);
            expect(persisted?.organizationName).toBe("Westbrook Municipality");
        });

        it("rejects a concedent that does not exist", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const missingConcedentId = "00000000-0000-7000-8000-000000000000";

            // Act
            const result = await updateConcedentAsAdminAction({
                concedentId: missingConcedentId,
                organizationName: "Phantom Municipality",
                concedentName: "Phantom Concedent",
                contactDetails: [],
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("forbids an unauthenticated caller and leaves the concedent unchanged", async () => {
            // Arrange
            const { concedentId } = await createConcedent({
                organizationName: "Eastgate Municipality",
                concedentName: "Eastgate Roads Concedent",
            });

            // Act / Assert
            await expect(
                updateConcedentAsAdminAction({
                    concedentId,
                    organizationName: "Tampered Municipality",
                    concedentName: "Tampered Concedent",
                    contactDetails: [],
                }),
            ).rejects.toThrow();
            const persisted =
                await concedentTestingRepository.findById(concedentId);
            expect(persisted?.organizationName).toBe("Eastgate Municipality");
        });

        it("forbids a concedent employee from updating another concedent", async () => {
            // Arrange: a target concedent, and an employee of a different concedent.
            const target = await createConcedent({
                organizationName: "Rivervale Municipality",
                concedentName: "Rivervale Roads Concedent",
            });
            await createConcedent({
                organizationName: "Lakemont Municipality",
                concedentName: "Lakemont Roads Concedent",
                signInAsConcedent: true,
            });

            // Act / Assert: the employee lacks `manage_all`, so the admin action
            // is forbidden and the target is untouched.
            await expect(
                updateConcedentAsAdminAction({
                    concedentId: target.concedentId,
                    organizationName: uniqueName("Hijacked Municipality"),
                    concedentName: uniqueName("Hijacked Concedent"),
                    contactDetails: [],
                }),
            ).rejects.toThrow();
            const persisted = await concedentTestingRepository.findById(
                target.concedentId,
            );
            expect(persisted?.organizationName).toBe("Rivervale Municipality");
        });
    });
});
