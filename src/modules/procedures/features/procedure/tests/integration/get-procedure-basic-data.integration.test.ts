import { describe, expect, it } from "vitest";

import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { expectSuccessResult } from "@/tests/default-assertions";
import {
    createConcedent,
    fillConcedentContactDetails,
} from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { createProcedureAction } from "../../application/create-procedure/create-procedure.action";
import { getProcedureBasicData } from "../../application/get-procedure-basic-data/get-procedure-basic-data";
import { ProcedureStatus } from "../../domain/procedure-status";
import {
    createConcedentOfficer,
    createMigratedOpenProcedureForOfficer,
} from "./procedure-initial-data-factory";
import { procedureTestingRepository } from "./procedure-testing-repository";

async function createDraftProcedureAsOfficer(options: {
    readonly organizationName: string;
    readonly concedentName: string;
    readonly concessionName: string;
}): Promise<{ readonly organizationId: string; readonly procedureId: string }> {
    const concedent = await createConcedent({
        organizationName: options.organizationName,
        concedentName: options.concedentName,
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedent.concedentId);
    const createResult = await createProcedureAction({
        concessionName: options.concessionName,
        isAboveEuropeanThreshold: false,
        jointConcedentOrganizationIds: [],
    });
    expectSuccessResult(createResult);

    return {
        organizationId: concedent.organizationId,
        procedureId: createResult.value.procedureId,
    };
}

describe("getProcedureBasicData", () => {
    describe("success", () => {
        it("returns the basic data of a procedure in the officer's organization", async () => {
            // Arrange
            const concessionName = "Lakeside Marina Concession";
            const { organizationId, procedureId } =
                await createDraftProcedureAsOfficer({
                    organizationName: uniqueName("Lakeside Municipality"),
                    concedentName: uniqueName("Lakeside Roads Concedent"),
                    concessionName,
                });

            // Act
            const procedure = await getProcedureBasicData(procedureId);

            // Assert
            expect(procedure?.id).toBe(procedureId);
            expect(procedure?.concedentOrganizationId).toBe(organizationId);
            expect(procedure?.concessionName).toBe(concessionName);
        });

        it("flags an open migrated procedure as awaiting enrichment until its basic data is enriched", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName("Enrichment Flag Municipality"),
                concedentName: uniqueName("Enrichment Flag Concedent"),
            });
            const { procedureId } = await createMigratedOpenProcedureForOfficer(
                {
                    concessionName: uniqueName("Enrichment Flag Concession"),
                    status: ProcedureStatus.Open,
                    submissionDeadline: null,
                },
            );
            const awaiting = await getProcedureBasicData(procedureId);
            await procedureTestingRepository.stampBasicDataEnriched(
                procedureId,
            );

            // Act
            const enriched = await getProcedureBasicData(procedureId);

            // Assert
            expect(awaiting?.isAwaitingEnrichment).toBe(true);
            expect(enriched?.isAwaitingEnrichment).toBe(false);
        });

        it("returns null for a procedure that does not exist", async () => {
            // Arrange
            await createDraftProcedureAsOfficer({
                organizationName: "Highland Basin Municipality",
                concedentName: "Highland Basin Roads Concedent",
                concessionName: "Highland Basin Initial Concession",
            });
            const missingProcedureId = "00000000-0000-4000-8000-000000000000";

            // Act
            const procedure = await getProcedureBasicData(missingProcedureId);

            // Assert
            expect(procedure).toBeNull();
        });
    });

    describe("failure", () => {
        it("forbids an officer from reading a procedure of another organization", async () => {
            // Arrange
            const owner = await createDraftProcedureAsOfficer({
                organizationName: uniqueName("Seaside Municipality"),
                concedentName: uniqueName("Seaside Roads Concedent"),
                concessionName: "Seaside Initial Concession",
            });
            await createConcedent({
                organizationName: "Foreign Reader Municipality",
                concedentName: "Foreign Reader Roads Concedent",
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                getProcedureBasicData(owner.procedureId),
            ).rejects.toThrow();
        });
    });
});
