import { describe, expect, it } from "vitest";

import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    attachConcessionDocument,
    createConcessionOfficer,
    createOfficerWithSpecialLawConcession,
    forceOpenConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { ConcessionDocumentType } from "../../../concession-documents/domain/concession-document-type";
import { terminateConcession } from "../../application/terminate-concession/terminate-concession";
import { terminateConcessionAction } from "../../application/terminate-concession/terminate-concession.action";
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionRepository } from "../../infrastructure/concession-repository";

const terminatedOn = new Date("2026-09-30T00:00:00.000Z");

async function createConcessionInForce(): Promise<{
    readonly organizationId: string;
    readonly concessionId: string;
    readonly employeeUserId: string;
}> {
    const { organizationId, concessionId, employeeUserId } =
        await createOfficerWithSpecialLawConcession();
    await forceOpenConcession({ concessionId });

    return { organizationId, concessionId, employeeUserId };
}

describe("terminateConcession", () => {
    describe("success", () => {
        it("ends a concession in force and records the day it ended", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            await attachConcessionDocument({
                concessionId,
                type: ConcessionDocumentType.TerminationAct,
            });

            // Act
            const result = await terminateConcession(
                concessionId,
                terminatedOn,
            );

            // Assert
            expectSuccessResult(result);
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Terminated);
            expect(concession?.terminatedOn).toEqual(terminatedOn);
        });

        it.each([
            ConcessionDocumentType.HandoverProtocol,
            ConcessionDocumentType.TerminationOther,
        ])("opens the gate on a single %s as well", async (type) => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            await attachConcessionDocument({ concessionId, type });

            // Act
            const result = await terminateConcession(
                concessionId,
                terminatedOn,
            );

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("refuses a concession in force that carries no termination document", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            await attachConcessionDocument({
                concessionId,
                type: ConcessionDocumentType.ContractOriginal,
            });

            // Act
            const result = await terminateConcession(
                concessionId,
                terminatedOn,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Open);
            expect(concession?.terminatedOn).toBeNull();
        });

        it("refuses a draft concession, which has no contract in force to end", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            await attachConcessionDocument({
                concessionId,
                type: ConcessionDocumentType.TerminationAct,
            });

            // Act
            const result = await terminateConcession(
                concessionId,
                terminatedOn,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Draft);
            expect(concession?.terminatedOn).toBeNull();
        });

        it("refuses a second termination rather than silently succeeding", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            await attachConcessionDocument({
                concessionId,
                type: ConcessionDocumentType.TerminationAct,
            });
            expectSuccessResult(
                await terminateConcession(concessionId, terminatedOn),
            );

            // Act
            const result = await terminateConcession(
                concessionId,
                new Date("2026-10-31T00:00:00.000Z"),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.terminatedOn).toEqual(terminatedOn);
        });
    });
});

describe("terminateConcessionAction", () => {
    describe("success", () => {
        it("terminates the concession and dates it", async () => {
            // Arrange
            const { concessionId, employeeUserId } =
                await createConcessionInForce();
            await attachConcessionDocument({
                concessionId,
                type: ConcessionDocumentType.TerminationAct,
            });

            // Act
            const result = await terminateConcessionAction({ concessionId });

            // Assert
            expectSuccessResult(result);
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Terminated);
            expect(concession?.terminatedOn).not.toBeNull();
            const logEntry =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.terminateConcession,
                        contextKey: "concessionId",
                        contextValue: concessionId,
                    },
                );
            expect(logEntry?.moduleType).toBe(
                applicationLogModuleType.concession,
            );
            expect(logEntry?.createdByUserId).toBe(employeeUserId);
            expect(logEntry?.context).toEqual({ concessionId });
        });
    });

    describe("failure", () => {
        it("forbids an officer of another concedent", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce();
            await attachConcessionDocument({
                concessionId,
                type: ConcessionDocumentType.TerminationAct,
            });
            await createConcessionOfficer({
                organizationName: uniqueName("Foreign Municipality"),
                concedentName: uniqueName("Foreign Beaches Concedent"),
            });

            // Act & Assert
            await expect(
                terminateConcessionAction({ concessionId }),
            ).rejects.toThrow();
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Open);
        });
    });
});
