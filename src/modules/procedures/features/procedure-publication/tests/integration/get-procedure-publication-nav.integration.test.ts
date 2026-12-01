import { describe, expect, it } from "vitest";

import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { expectSuccessResult } from "@/tests/default-assertions";
import {
    createConcedent,
    fillConcedentContactDetails,
} from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { createProcedureAction } from "../../../procedure/application/create-procedure/create-procedure.action";
import { answerStandardRegimeSubject } from "../../../procedure/tests/integration/procedure-initial-data-factory";
import { createProcedurePublicationAction } from "../../application/create-procedure-publication/create-procedure-publication.action";
import { getProcedurePublicationNav } from "../../application/get-procedure-publication-nav/get-procedure-publication-nav";

describe("getProcedurePublicationNav", () => {
    describe("success", () => {
        it("returns an empty list for a procedure without a publication form", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "PubNav Empty Municipality",
                concedentName: "PubNav Empty Concedent",
                roles: [
                    authorizationRoleNames.organizationAdministrator,
                    authorizationRoleNames.organizationOfficer,
                ],
                signInAsConcedent: true,
            });
            await fillConcedentContactDetails(concedent.concedentId);
            const createProcedureResult = await createProcedureAction({
                concessionName: "PubNav Empty Concession",
                isAboveEuropeanThreshold: true,
                jointConcedentOrganizationIds: [],
            });
            expectSuccessResult(createProcedureResult);

            // Act
            const nav = await getProcedurePublicationNav(
                createProcedureResult.value.procedureId,
            );

            // Assert
            expect(nav).toHaveLength(0);
        });

        it("lists the visible top-level sections of a created concession-notice form", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "PubNav Sections Municipality",
                concedentName: "PubNav Sections Concedent",
                roles: [
                    authorizationRoleNames.organizationAdministrator,
                    authorizationRoleNames.organizationOfficer,
                ],
                signInAsConcedent: true,
            });
            await fillConcedentContactDetails(concedent.concedentId);
            const createProcedureResult = await createProcedureAction({
                concessionName: "PubNav Sections Concession",
                isAboveEuropeanThreshold: true,
                jointConcedentOrganizationIds: [],
            });
            expectSuccessResult(createProcedureResult);
            const { procedureId } = createProcedureResult.value;
            await answerStandardRegimeSubject(procedureId);
            const createPublicationResult =
                await createProcedurePublicationAction({ procedureId });
            expectSuccessResult(createPublicationResult);

            // Act
            const nav = await getProcedurePublicationNav(procedureId);

            // Assert
            expect(nav).toHaveLength(1);
            expect(nav[0]?.publicationId).toBe(
                createPublicationResult.value.procedurePublicationId,
            );
            const sectionIds = nav[0]?.sections.map((section) => section.id);
            expect(sectionIds).toContain("GR-Buyer");
            expect(sectionIds).toContain("GR-Procedure");
            expect(sectionIds).toContain("GR-Lot");
            expect(sectionIds).toContain("GR-Organisations-Section");
            expect(sectionIds).not.toContain("GR-LotsGroup");
            expect(sectionIds).not.toContain("GR-Change");
        });
    });

    describe("failure", () => {
        it("forbids an officer from reading the publication nav of another organization", async () => {
            // Arrange
            const owner = await createConcedent({
                organizationName: uniqueName("PubNav Owner Municipality"),
                concedentName: uniqueName("PubNav Owner Concedent"),
                roles: [
                    authorizationRoleNames.organizationAdministrator,
                    authorizationRoleNames.organizationOfficer,
                ],
                signInAsConcedent: true,
            });
            await fillConcedentContactDetails(owner.concedentId);
            const createProcedureResult = await createProcedureAction({
                concessionName: "PubNav Owner Concession",
                isAboveEuropeanThreshold: true,
                jointConcedentOrganizationIds: [],
            });
            expectSuccessResult(createProcedureResult);
            const { procedureId } = createProcedureResult.value;
            await answerStandardRegimeSubject(procedureId);
            const createPublicationResult =
                await createProcedurePublicationAction({ procedureId });
            expectSuccessResult(createPublicationResult);
            await createConcedent({
                organizationName: uniqueName("PubNav Foreign Municipality"),
                concedentName: uniqueName("PubNav Foreign Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                getProcedurePublicationNav(procedureId),
            ).rejects.toThrow();
        });

        it("forbids an officer from reading the publication nav of a procedure with no publications in another organization", async () => {
            // Arrange
            const owner = await createConcedent({
                organizationName: uniqueName("PubNav Empty Owner Municipality"),
                concedentName: uniqueName("PubNav Empty Owner Concedent"),
                roles: [
                    authorizationRoleNames.organizationAdministrator,
                    authorizationRoleNames.organizationOfficer,
                ],
                signInAsConcedent: true,
            });
            await fillConcedentContactDetails(owner.concedentId);
            const createProcedureResult = await createProcedureAction({
                concessionName: "PubNav Empty Foreign Concession",
                isAboveEuropeanThreshold: true,
                jointConcedentOrganizationIds: [],
            });
            expectSuccessResult(createProcedureResult);
            const { procedureId } = createProcedureResult.value;
            // No publication is created, so the nav's link list is empty.
            await createConcedent({
                organizationName: uniqueName(
                    "PubNav Empty Foreign Municipality",
                ),
                concedentName: uniqueName("PubNav Empty Foreign Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                getProcedurePublicationNav(procedureId),
            ).rejects.toThrow();
        });
    });
});
