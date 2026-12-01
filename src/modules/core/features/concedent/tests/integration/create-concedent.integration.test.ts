import { describe, expect, it } from "vitest";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { OrganizationType } from "@/building-blocks/domain/organization-type";
import { failureKind } from "@/building-blocks/domain/result";
import { roleNamesByOrganizationType } from "@/building-blocks/infrastructure/authorization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { capturedDomainEvents } from "@/tests/integration/context";
import { signInAsSeededSystemAdministrator } from "@/tests/integration/test-auth";
import { seededSystemAdministrator } from "@/tests/integration/test-repository";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { organizationTestingRepository } from "../../../organization/tests/integration/organization-testing-repository";
import { createConcedentAction } from "../../application/create-concedent/create-concedent.action";
import { ConcedentNameMaxLength } from "../../domain/concedent";
import { ConcedentContactDetailsType } from "../../domain/concedent-contact-details-type";
import { ConcedentCreatedEvent } from "../../domain/domain-events";
import { concedentTestingRepository } from "./concedent-testing-repository";

const concedentType = ConcedentType.Municipal;

describe("createConcedentAction", () => {
    describe("success", () => {
        it("persists a concedent with both names and creates its organization", async () => {
            // Arrange
            const organizationName = "Riverside Municipality";
            const concedentName = "Riverside Roads Concedent";
            const invitationEmail = "riverside-admin@example.test";
            await signInAsSeededSystemAdministrator();

            // Act
            const result = await createConcedentAction({
                concedentName,
                concedentType,
                invitationEmail,
                organizationName,
            });

            // Assert
            expectSuccessResult(result);
            const { concedentId, organizationId } = result.value;
            expect(
                capturedDomainEvents.some(
                    (event) => event.type === ConcedentCreatedEvent.type,
                ),
            ).toBe(true);

            const persistedConcedent =
                await concedentTestingRepository.findById(concedentId);
            expect(persistedConcedent?.organizationId).toBe(organizationId);
            expect(persistedConcedent?.organizationName).toBe(organizationName);
            expect(persistedConcedent?.concedentName).toBe(concedentName);
            expect(persistedConcedent?.concedentType).toBe(concedentType);

            const persistedOrganization =
                await organizationTestingRepository.findById(organizationId);
            expect(persistedOrganization?.name).toBe(organizationName);

            const persistedContactDetails =
                await concedentTestingRepository.findContactDetailsByConcedentId(
                    concedentId,
                );
            expect(
                persistedContactDetails.map((details) => details.type),
            ).toEqual([
                ConcedentContactDetailsType.Concedent,
                ConcedentContactDetailsType.Service,
            ]);
            for (const details of persistedContactDetails) {
                expect(details.districtId).toBeNull();
                expect(details.municipalityId).toBeNull();
                expect(details.settlementId).toBeNull();
                expect(details.nutsCode).toBeNull();
                expect(details.postCode).toBeNull();
                expect(details.address).toBeNull();
                expect(details.email).toBeNull();
                expect(details.websiteUrl).toBeNull();
                expect(details.phoneNumber).toBeNull();
                expect(details.faxNumber).toBeNull();
                expect(details.serviceName).toBeNull();
            }
        });

        it("invites the contact with every concedent role", async () => {
            // Arrange
            const organizationName = uniqueName("Brookfield Municipality");
            const concedentName = uniqueName("Brookfield Roads Concedent");
            const invitationEmail = "brookfield-admin@example.test";
            const expectedRoles = Object.values(
                roleNamesByOrganizationType[OrganizationType.Concedent],
            ).join(",");
            await signInAsSeededSystemAdministrator();

            // Act
            const result = await createConcedentAction({
                concedentName,
                concedentType,
                invitationEmail,
                organizationName,
            });

            // Assert
            expectSuccessResult(result);
            const persistedInvitation =
                await organizationTestingRepository.findPendingInvitationByEmail(
                    result.value.organizationId,
                    invitationEmail,
                );
            expect(persistedInvitation?.email).toBe(invitationEmail);
            expect(persistedInvitation?.role).toBe(expectedRoles);
            expect(persistedInvitation?.status).toBe("pending");
        });

        it("accepts names longer than 50 characters", async () => {
            // Arrange
            const organizationName = uniqueName(
                "Министерство на регионалното развитие и благоустройството",
            );
            const concedentName = uniqueName(
                "Министър на регионалното развитие и благоустройството",
            );
            await signInAsSeededSystemAdministrator();

            // Act
            const result = await createConcedentAction({
                concedentName,
                concedentType,
                invitationEmail: "regional-development-admin@example.test",
                organizationName,
            });

            // Assert
            expectSuccessResult(result);
            const persistedConcedent =
                await concedentTestingRepository.findById(
                    result.value.concedentId,
                );
            expect(persistedConcedent?.organizationName).toBe(organizationName);
            expect(persistedConcedent?.concedentName).toBe(concedentName);
        });
    });

    describe("failure", () => {
        it("rejects a concedent name that exceeds the max length", async () => {
            // Arrange
            const organizationName = "Hilltop Municipality";
            const concedentName = "x".repeat(ConcedentNameMaxLength + 1);
            const invitationEmail = "hilltop-admin@example.test";
            await signInAsSeededSystemAdministrator();

            // Act
            const result = await createConcedentAction({
                concedentName,
                concedentType,
                invitationEmail,
                organizationName,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concedentName"]],
            });
            expect(
                await concedentTestingRepository.findByOrganizationName(
                    organizationName,
                ),
            ).toBeNull();
        });

        it("rejects an empty organization name", async () => {
            // Arrange
            const concedentName = uniqueName("Lakeside Roads Concedent");
            const invitationEmail = "lakeside-admin@example.test";
            await signInAsSeededSystemAdministrator();

            // Act
            const result = await createConcedentAction({
                concedentName,
                concedentType,
                invitationEmail,
                organizationName: "   ",
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["organizationName"]],
            });
        });

        it("rejects an empty concedent name", async () => {
            // Arrange
            const organizationName = uniqueName("Seaside Municipality");
            const invitationEmail = "seaside-admin@example.test";
            await signInAsSeededSystemAdministrator();

            // Act
            const result = await createConcedentAction({
                concedentName: "   ",
                concedentType,
                invitationEmail,
                organizationName,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concedentName"]],
            });
            expect(
                await concedentTestingRepository.findByOrganizationName(
                    organizationName,
                ),
            ).toBeNull();
        });

        it("rejects an invitation email that already belongs to an employee", async () => {
            // Arrange
            const organizationName = "Meadow Municipality";
            const concedentName = "Meadow Roads Concedent";
            const invitationEmail = seededSystemAdministrator.email;
            await signInAsSeededSystemAdministrator();

            // Act
            const result = await createConcedentAction({
                concedentName,
                concedentType,
                invitationEmail,
                organizationName,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.state,
                issuePaths: [["invitationEmail"]],
            });
            expect(
                await concedentTestingRepository.findByOrganizationName(
                    organizationName,
                ),
            ).toBeNull();
        });
    });
});
