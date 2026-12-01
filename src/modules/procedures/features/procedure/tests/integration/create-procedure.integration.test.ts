import { describe, expect, it } from "vitest";

import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    blockOrganization,
    createConcedent,
    fillConcedentContactDetails,
    renameConcedentProfile,
} from "@/tests/integration/shared-initial-data-factory";
import { findSeededSystemAdminOrganization } from "@/tests/integration/test-repository";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { createProcedureAction } from "../../application/create-procedure/create-procedure.action";
import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureTestingRepository } from "./procedure-testing-repository";

describe("createProcedureAction", () => {
    describe("success", () => {
        it("persists a draft procedure for the active organization of an officer", async () => {
            // Arrange
            const concessionName = "Highland Bridge Concession";
            const isAboveEuropeanThreshold = true;
            const concedent = await createConcedent({
                organizationName: "Highland Municipality",
                concedentName: "Highland Roads Concedent",
                roles: [
                    authorizationRoleNames.organizationAdministrator,
                    authorizationRoleNames.organizationOfficer,
                ],
                signInAsConcedent: true,
            });
            await fillConcedentContactDetails(concedent.concedentId);

            // Act
            const result = await createProcedureAction({
                concessionName,
                isAboveEuropeanThreshold,
                jointConcedentOrganizationIds: [],
            });

            // Assert
            expectSuccessResult(result);
            const persistedProcedure =
                await procedureTestingRepository.findById(
                    result.value.procedureId,
                );
            expect(persistedProcedure?.concedentOrganizationId).toBe(
                concedent.organizationId,
            );
            expect(persistedProcedure?.concessionName).toBe(concessionName);
            expect(persistedProcedure?.isAboveEuropeanThreshold).toBe(
                isAboveEuropeanThreshold,
            );
            expect(persistedProcedure?.status).toBe(ProcedureStatus.Draft);
            expect(
                await procedureTestingRepository.findJointConcedentOrganizationIds(
                    result.value.procedureId,
                ),
            ).toEqual([]);
        });

        it("persists every joint concedent, of mixed types, in the order named", async () => {
            // Arrange
            const concessionName = uniqueName("Joint Bridge Concession");
            const municipalPartner = await createConcedent({
                organizationName: uniqueName("JointPartner Municipality"),
                concedentName: uniqueName("JointPartner Mayor"),
                concedentType: ConcedentType.Municipal,
            });
            const statePartner = await createConcedent({
                organizationName: uniqueName("JointPartner Ministry"),
                concedentName: uniqueName("JointPartner Minister"),
                concedentType: ConcedentType.State,
            });
            const jointConcedentOrganizationIds = [
                statePartner.organizationId,
                municipalPartner.organizationId,
            ];
            const concedent = await createConcedent({
                organizationName: uniqueName("JointPrimary Municipality"),
                concedentName: uniqueName("JointPrimary Roads Concedent"),
                roles: [
                    authorizationRoleNames.organizationAdministrator,
                    authorizationRoleNames.organizationOfficer,
                ],
                signInAsConcedent: true,
            });
            await fillConcedentContactDetails(concedent.concedentId);

            // Act
            const result = await createProcedureAction({
                concessionName,
                isAboveEuropeanThreshold: false,
                jointConcedentOrganizationIds,
            });

            // Assert
            expectSuccessResult(result);
            const persistedProcedure =
                await procedureTestingRepository.findById(
                    result.value.procedureId,
                );
            expect(
                await procedureTestingRepository.findJointConcedentOrganizationIds(
                    result.value.procedureId,
                ),
            ).toEqual(jointConcedentOrganizationIds);
            expect(persistedProcedure?.concedentOrganizationId).toBe(
                concedent.organizationId,
            );
        });

        it("seeds the concedent and joint concedent names from their profiles and keeps them after a profile rename", async () => {
            // Arrange
            const partnerName = uniqueName("Snapshot Partner Minister");
            const partner = await createConcedent({
                organizationName: uniqueName("Snapshot Partner Ministry"),
                concedentName: partnerName,
                concedentType: ConcedentType.State,
            });
            const primaryName = uniqueName("Snapshot Primary Mayor");
            const concedent = await createConcedent({
                organizationName: uniqueName("Snapshot Primary Municipality"),
                concedentName: primaryName,
                roles: [
                    authorizationRoleNames.organizationAdministrator,
                    authorizationRoleNames.organizationOfficer,
                ],
                signInAsConcedent: true,
            });
            await fillConcedentContactDetails(concedent.concedentId);
            const result = await createProcedureAction({
                concessionName: uniqueName("Snapshot Bridge Concession"),
                isAboveEuropeanThreshold: false,
                jointConcedentOrganizationIds: [partner.organizationId],
            });
            expectSuccessResult(result);

            // Act
            await renameConcedentProfile({
                organizationId: concedent.organizationId,
                concedentName: uniqueName("Renamed Primary Mayor"),
            });
            await renameConcedentProfile({
                organizationId: partner.organizationId,
                concedentName: uniqueName("Renamed Partner Minister"),
            });

            // Assert
            const persisted = await prisma.procedure.findUniqueOrThrow({
                where: { id: result.value.procedureId },
                select: {
                    concedentName: true,
                    jointConcedents: {
                        select: { organizationId: true, concedentName: true },
                    },
                },
            });
            expect(persisted.concedentName).toBe(primaryName);
            expect(persisted.jointConcedents).toEqual([
                {
                    organizationId: partner.organizationId,
                    concedentName: partnerName,
                },
            ]);
        });
    });

    describe("failure", () => {
        it("rejects a blocked concedent as a joint concedent and persists nothing", async () => {
            // Arrange
            const partner = await createConcedent({
                organizationName: uniqueName("JointBlocked Ministry"),
                concedentName: uniqueName("JointBlocked Minister"),
            });
            const concedent = await createConcedent({
                organizationName: uniqueName(
                    "JointBlockedPrimary Municipality",
                ),
                concedentName: uniqueName("JointBlockedPrimary Concedent"),
                roles: [
                    authorizationRoleNames.organizationAdministrator,
                    authorizationRoleNames.organizationOfficer,
                ],
                signInAsConcedent: true,
            });
            await fillConcedentContactDetails(concedent.concedentId);
            await blockOrganization(partner.organizationId);

            // Act
            const result = await createProcedureAction({
                concessionName: uniqueName("JointBlocked Concession"),
                isAboveEuropeanThreshold: false,
                jointConcedentOrganizationIds: [partner.organizationId],
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.issues?.[0]?.path).toEqual([
                "jointConcedentOrganizationIds",
            ]);
            expect(
                await procedureTestingRepository.findByConcedentOrganizationId(
                    concedent.organizationId,
                ),
            ).toEqual([]);
        });

        it("rejects an organization that is not a concedent as a joint concedent and persists nothing", async () => {
            // Arrange
            const systemAdminOrganization =
                await findSeededSystemAdminOrganization();
            const concedent = await createConcedent({
                organizationName: uniqueName("JointNonConcedent Municipality"),
                concedentName: uniqueName("JointNonConcedent Concedent"),
                roles: [
                    authorizationRoleNames.organizationAdministrator,
                    authorizationRoleNames.organizationOfficer,
                ],
                signInAsConcedent: true,
            });
            await fillConcedentContactDetails(concedent.concedentId);

            // Act
            const result = await createProcedureAction({
                concessionName: uniqueName("JointNonConcedent Concession"),
                isAboveEuropeanThreshold: false,
                jointConcedentOrganizationIds: [systemAdminOrganization.id],
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(
                await procedureTestingRepository.findByConcedentOrganizationId(
                    concedent.organizationId,
                ),
            ).toEqual([]);
        });

        it("rejects the conducting concedent naming itself as a joint concedent and persists nothing", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: uniqueName("JointSelf Municipality"),
                concedentName: uniqueName("JointSelf Concedent"),
                roles: [
                    authorizationRoleNames.organizationAdministrator,
                    authorizationRoleNames.organizationOfficer,
                ],
                signInAsConcedent: true,
            });
            await fillConcedentContactDetails(concedent.concedentId);

            // Act
            const result = await createProcedureAction({
                concessionName: uniqueName("JointSelf Concession"),
                isAboveEuropeanThreshold: false,
                jointConcedentOrganizationIds: [concedent.organizationId],
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(
                await procedureTestingRepository.findByConcedentOrganizationId(
                    concedent.organizationId,
                ),
            ).toEqual([]);
        });

        it("rejects a concedent whose contact details are not filled and persists nothing", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "Emptyprofile Municipality",
                concedentName: "Emptyprofile Roads Concedent",
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act
            const result = await createProcedureAction({
                concessionName: "Emptyprofile Bridge Concession",
                isAboveEuropeanThreshold: false,
                jointConcedentOrganizationIds: [],
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(
                await procedureTestingRepository.findByConcedentOrganizationId(
                    concedent.organizationId,
                ),
            ).toEqual([]);
        });

        it("forbids an employee whose role lacks the manage permission and persists nothing", async () => {
            // Arrange
            const concessionName = uniqueName("Meadowbrook Park Concession");
            const concedent = await createConcedent({
                organizationName: uniqueName("Meadowbrook Municipality1"),
                concedentName: uniqueName("Meadowbrook Roads Concedent"),
                roles: [authorizationRoleNames.organizationAdministrator],
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                createProcedureAction({
                    concessionName,
                    isAboveEuropeanThreshold: false,
                    jointConcedentOrganizationIds: [],
                }),
            ).rejects.toThrow();
            expect(
                await procedureTestingRepository.findByConcedentOrganizationId(
                    concedent.organizationId,
                ),
            ).toEqual([]);
        });
    });
});
