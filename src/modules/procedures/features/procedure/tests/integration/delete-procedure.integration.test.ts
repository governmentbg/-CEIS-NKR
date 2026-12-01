import { describe, expect, it } from "vitest";

import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import { failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import {
    createConcedent,
    fillConcedentContactDetails,
} from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { createProcedureAction } from "../../application/create-procedure/create-procedure.action";
import { createProcedureAmendmentAction } from "../../application/create-procedure-amendment/create-procedure-amendment.action";
import { deleteProcedure } from "../../application/delete-procedure/delete-procedure";
import { deleteProcedureAction } from "../../application/delete-procedure/delete-procedure.action";
import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureRepository } from "../../infrastructure/procedure-repository";
import { procedureTestingRepository } from "./procedure-testing-repository";

const deletedAt = new Date("2026-08-15T10:00:00.000Z");

async function loadProcedure(procedureId: string) {
    const procedure = await procedureRepository.findById(procedureId);
    if (!procedure) {
        throw new Error(`Expected procedure ${procedureId} to exist.`);
    }

    return procedure;
}

async function createDraftProcedureOfficer(label: string): Promise<{
    readonly organizationId: string;
    readonly employeeUserId: string;
}> {
    const { concedentId, organizationId, employeeUserId } =
        await createConcedent({
            organizationName: uniqueName(`Delete ${label} Municipality`),
            concedentName: uniqueName(`Delete ${label} Concedent`),
            roles: [
                authorizationRoleNames.organizationAdministrator,
                authorizationRoleNames.organizationOfficer,
            ],
            signInAsConcedent: true,
        });
    await fillConcedentContactDetails(concedentId);

    return { organizationId, employeeUserId };
}

async function createDraftProcedure(label: string): Promise<{
    readonly organizationId: string;
    readonly procedureId: string;
    readonly employeeUserId: string;
}> {
    const { organizationId, employeeUserId } =
        await createDraftProcedureOfficer(label);
    const createResult = await createProcedureAction({
        concessionName: uniqueName(`Delete ${label} Procedure`),
        isAboveEuropeanThreshold: false,
        jointConcedentOrganizationIds: [],
    });
    expectSuccessResult(createResult);

    return {
        organizationId,
        procedureId: createResult.value.procedureId,
        employeeUserId,
    };
}

describe("deleteProcedure", () => {
    describe("success", () => {
        it("soft-deletes a draft and dates it", async () => {
            // Arrange
            const { procedureId } = await createDraftProcedure("Success");

            // Act
            const procedureEntity = await loadProcedure(procedureId);
            const result = await deleteProcedure(procedureEntity, deletedAt);

            // Assert
            expectSuccessResult(result);
            const procedure = await procedureRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.Deleted);
            expect(procedure?.deletedAt).toEqual(deletedAt);
        });
    });

    describe("failure", () => {
        it("refuses an amendment, leaving it undeleted", async () => {
            // Arrange
            const { procedureId } = await createDraftProcedure("Amendment");
            await procedureTestingRepository.markOpenForSubmission(procedureId);
            const amendmentResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(amendmentResult);
            const { amendmentId } = amendmentResult.value;

            // Act
            const amendmentEntity = await loadProcedure(amendmentId);
            const result = await deleteProcedure(amendmentEntity, deletedAt);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const amendment = await procedureRepository.findById(amendmentId);
            expect(amendment?.status).toBe(ProcedureStatus.Draft);
            expect(amendment?.deletedAt).toBeNull();
        });

        it("refuses a procedure that is not a draft", async () => {
            // Arrange
            const { procedureId } = await createDraftProcedure("NotDraft");
            await procedureTestingRepository.markOpenForSubmission(procedureId);

            // Act
            const procedureEntity = await loadProcedure(procedureId);
            const result = await deleteProcedure(procedureEntity, deletedAt);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const procedure = await procedureRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.Open);
            expect(procedure?.deletedAt).toBeNull();
        });
    });
});

describe("deleteProcedureAction", () => {
    describe("success", () => {
        it("deletes the procedure and records who did it", async () => {
            // Arrange
            const { procedureId, employeeUserId } =
                await createDraftProcedure("Action");

            // Act
            const result = await deleteProcedureAction({ procedureId });

            // Assert
            expectSuccessResult(result);
            const procedure = await procedureRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.Deleted);
            expect(procedure?.deletedAt).not.toBeNull();
            const logEntry =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.deleteProcedure,
                        contextKey: "procedureId",
                        contextValue: procedureId,
                    },
                );
            expect(logEntry?.moduleType).toBe(
                applicationLogModuleType.procedure,
            );
            expect(logEntry?.createdByUserId).toBe(employeeUserId);
            expect(logEntry?.context).toEqual({ procedureId });
        });
    });

    describe("failure", () => {
        it("forbids an officer of another concedent", async () => {
            // Arrange
            const { procedureId } = await createDraftProcedure("Forbidden");
            await createDraftProcedureOfficer("ForbiddenForeign");

            // Act & Assert
            await expect(
                deleteProcedureAction({ procedureId }),
            ).rejects.toThrow();
            const procedure = await procedureRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.Draft);
        });
    });
});
