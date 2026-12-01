import { describe, expect, it } from "vitest";

import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { createProcedureAmendmentAction } from "../../application/create-procedure-amendment/create-procedure-amendment.action";
import { suspendProcedureAction } from "../../application/suspend-procedure/suspend-procedure.action";
import { ProcedureStatus } from "../../domain/procedure-status";
import {
    createConcedentOfficer,
    createMigratedOpenProcedureForOfficer,
    createProcedureForOfficer,
} from "./procedure-initial-data-factory";
import { procedureTestingRepository } from "./procedure-testing-repository";

async function createOpenProcedureForOfficer(namePrefix: string): Promise<{
    readonly procedureId: string;
    readonly userId: string;
}> {
    const { userId } = await createConcedentOfficer({
        organizationName: uniqueName(`${namePrefix} Org`),
        concedentName: uniqueName(`${namePrefix} Conc`),
    });
    const { procedureId } = await createProcedureForOfficer({
        concessionName: uniqueName(`${namePrefix} Concession`),
    });
    await procedureTestingRepository.markOpenForSubmission(procedureId);

    return { procedureId, userId };
}

describe("suspendProcedureAction", { timeout: 60_000 }, () => {
    describe("success", () => {
        it("suspends an open procedure without any complaint and logs it", async () => {
            // Arrange
            const { procedureId, userId } =
                await createOpenProcedureForOfficer("Suspend Open");

            // Act
            const result = await suspendProcedureAction({ procedureId });

            // Assert
            expectSuccessResult(result);
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.Suspended);
            expect(procedure?.suspendedAt).not.toBeNull();
            const logEntry =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.suspendProcedure,
                        contextKey: "procedureId",
                        contextValue: procedureId,
                    },
                );
            expect(logEntry?.moduleType).toBe(
                applicationLogModuleType.procedure,
            );
            expect(logEntry?.createdByUserId).toBe(userId);
            expect(logEntry?.context).toEqual({ procedureId });
        });
    });

    describe("failure", () => {
        it.each([ProcedureStatus.Suspended, ProcedureStatus.Completed])(
            "rejects a %s procedure and leaves it as it is",
            async (status) => {
                // Arrange
                const { procedureId } =
                    await createOpenProcedureForOfficer("Suspend NotOpen");
                await procedureTestingRepository.setStatusAndSubmissionDeadline(
                    procedureId,
                    status,
                    null,
                );

                // Act
                const result = await suspendProcedureAction({ procedureId });

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
                expect(result.error.messageKeyword).toBe(
                    keywords.procedures.errors
                        .procedureSuspensionRequiresOpenStatus,
                );
                const procedure =
                    await procedureTestingRepository.findById(procedureId);
                expect(procedure?.status).toBe(status);
                expect(
                    await applicationLogTestingRepository.countByOperationAndContextValue(
                        {
                            operationType:
                                applicationLogOperationType.suspendProcedure,
                            contextKey: "procedureId",
                            contextValue: procedureId,
                        },
                    ),
                ).toBe(0);
            },
        );

        it("rejects an amendment", async () => {
            // Arrange
            const { procedureId } =
                await createOpenProcedureForOfficer("Suspend Amendment");
            const amendmentResult = await createProcedureAmendmentAction({
                procedureId,
            });
            expectSuccessResult(amendmentResult);
            const { amendmentId } = amendmentResult.value;

            // Act
            const result = await suspendProcedureAction({
                procedureId: amendmentId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.amendmentCannotBeSuspended,
            );
            const amendment =
                await procedureTestingRepository.findById(amendmentId);
            expect(amendment?.status).toBe(ProcedureStatus.Draft);
        });

        it("rejects a migrated procedure awaiting enrichment", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName("Suspend Migrated Org"),
                concedentName: uniqueName("Suspend Migrated Conc"),
            });
            const { procedureId } = await createMigratedOpenProcedureForOfficer(
                {
                    concessionName: uniqueName("Suspend Migrated Concession"),
                    status: ProcedureStatus.Open,
                    submissionDeadline: null,
                },
            );

            // Act
            const result = await suspendProcedureAction({ procedureId });

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                keywords.migratedRecord.errors.awaitingEnrichment,
            );
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.Open);
        });
    });
});
