import { describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { capturedDomainEvents } from "@/tests/integration/context";
import { signInAsSeededSystemAdministrator } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { updateConcedentAction } from "../../application/update-concedent/update-concedent.action";
import { ConcedentContactDetailsType } from "../../domain/concedent-contact-details-type";
import { ConcedentUpdatedEvent } from "../../domain/domain-events";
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

describe("updateConcedentAction", () => {
    describe("success", () => {
        it("updates every contact-details field of the employee's own concedent", async () => {
            // Arrange
            const { concedentId } = await createConcedent({
                organizationName: uniqueName("Brookfield Municipality"),
                concedentName: uniqueName("Brookfield Roads Concedent"),
                signInAsConcedent: true,
            });

            // Act
            const result = await updateConcedentAction({
                concedentId,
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
            expect(
                capturedDomainEvents.some(
                    (event) => event.type === ConcedentUpdatedEvent.type,
                ),
            ).toBe(true);
        });
    });

    describe("failure", () => {
        it("rejects a concedent id that is not a valid identifier", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();

            // Act
            const result = await updateConcedentAction({
                concedentId: "not-a-uuid",
                contactDetails: [],
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concedentId"]],
            });
        });

        it("rejects a concedent that does not exist", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const missingConcedentId = "00000000-0000-7000-8000-000000000000";

            // Act
            const result = await updateConcedentAction({
                concedentId: missingConcedentId,
                contactDetails: [],
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("forbids a system administrator that is not a member of the concedent organization", async () => {
            // Arrange: the seeded administrator holds `manage_all` but is not a
            // member of the concedent organization, so the org-scoped `manage`
            // check fails.
            const { concedentId } = await createConcedent({
                organizationName: "Southport Municipality",
                concedentName: "Southport Roads Concedent",
            });
            await signInAsSeededSystemAdministrator();

            // Act / Assert
            await expect(
                updateConcedentAction({ concedentId, contactDetails: [] }),
            ).rejects.toThrow();
            const contactDetails =
                await concedentTestingRepository.findContactDetailsByConcedentId(
                    concedentId,
                );
            expect(contactDetails).not.toHaveLength(0);
            for (const details of contactDetails) {
                expect(details.address).toBeNull();
            }
        });

        it("forbids an employee from updating another concedent", async () => {
            // Arrange: a target concedent, and an employee of a different concedent.
            const target = await createConcedent({
                organizationName: "Glenwood Municipality",
                concedentName: "Glenwood Roads Concedent",
            });
            await createConcedent({
                organizationName: "Fairhaven Municipality",
                concedentName: "Fairhaven Roads Concedent",
                signInAsConcedent: true,
            });

            // Act / Assert: the employee has `manage` only on its own
            // organization, so updating another concedent is forbidden.
            await expect(
                updateConcedentAction({
                    concedentId: target.concedentId,
                    contactDetails: [],
                }),
            ).rejects.toThrow();
            const contactDetails =
                await concedentTestingRepository.findContactDetailsByConcedentId(
                    target.concedentId,
                );
            for (const details of contactDetails) {
                expect(details.address).toBeNull();
            }
        });
    });
});
