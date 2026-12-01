import { afterEach, describe, expect, it, vi } from "vitest";

import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failure, failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { AmendmentDecision } from "../../../amendment-decision/domain/amendment-decision";
import { createProcedureAmendmentAction } from "../../application/create-procedure-amendment/create-procedure-amendment.action";
import { resumeProcedureFromSuspensionAction } from "../../application/resume-procedure-from-suspension/resume-procedure-from-suspension.action";
import { resumeProcedureAmendmentOutcome } from "../../application/resume-procedure-from-suspension/resume-procedure-with-amendment";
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

async function createSuspendedProcedureForOfficer(namePrefix: string) {
    const fixture = await createOpenProcedureForOfficer(namePrefix);
    await procedureTestingRepository.setSuspension(fixture.procedureId);

    return fixture;
}

// An amendment exists only while the original is live, so it is created on the
// open procedure before the procedure is suspended.
async function createSuspendedProcedureWithAmendment(namePrefix: string) {
    const fixture = await createOpenProcedureForOfficer(namePrefix);
    const amendmentResult = await createProcedureAmendmentAction({
        procedureId: fixture.procedureId,
    });
    expectSuccessResult(amendmentResult);
    await procedureTestingRepository.setSuspension(fixture.procedureId);

    return { ...fixture, amendmentId: amendmentResult.value.amendmentId };
}

function countResumeLogEntries(procedureId: string): Promise<number> {
    return applicationLogTestingRepository.countByOperationAndContextValue({
        operationType:
            applicationLogOperationType.resumeProcedureFromSuspension,
        contextKey: "procedureId",
        contextValue: procedureId,
    });
}

describe("resumeProcedureFromSuspensionAction", { timeout: 90_000 }, () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe("success", () => {
        it("resumes a suspended procedure, creates its amendment and logs both", async () => {
            // Arrange
            const { procedureId, userId } =
                await createSuspendedProcedureForOfficer("Resume Created");

            // Act
            const result = await resumeProcedureFromSuspensionAction({
                procedureId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.outcome).toBe(
                resumeProcedureAmendmentOutcome.created,
            );
            const [procedure, amendment, resumeEntry, createEntry] =
                await Promise.all([
                    procedureTestingRepository.findById(procedureId),
                    procedureTestingRepository.findAmendmentByOriginalProcedureId(
                        procedureId,
                    ),
                    applicationLogTestingRepository.findByOperationAndContextValue(
                        {
                            operationType:
                                applicationLogOperationType.resumeProcedureFromSuspension,
                            contextKey: "procedureId",
                            contextValue: procedureId,
                        },
                    ),
                    applicationLogTestingRepository.findByOperationAndContextValue(
                        {
                            operationType:
                                applicationLogOperationType.createProcedureAmendment,
                            contextKey: "procedureId",
                            contextValue: procedureId,
                        },
                    ),
                ]);
            expect(procedure?.status).toBe(ProcedureStatus.Open);
            expect(procedure?.suspendedAt).toBeNull();
            expect(procedure?.resumptionAt).not.toBeNull();
            expect(amendment?.id).toBe(result.value.amendmentId);
            expect(amendment?.status).toBe(ProcedureStatus.Draft);
            expect(resumeEntry?.moduleType).toBe(
                applicationLogModuleType.procedure,
            );
            expect(resumeEntry?.createdByUserId).toBe(userId);
            expect(resumeEntry?.context).toEqual({
                procedureId,
                resumedToStatus: ProcedureStatus.Open,
                amendmentId: result.value.amendmentId,
                amendmentOutcome: resumeProcedureAmendmentOutcome.created,
            });
            expect(createEntry?.context).toEqual({
                procedureId,
                amendmentId: result.value.amendmentId,
            });
        });

        it("reuses a draft amendment instead of creating a second one", async () => {
            // Arrange
            const { procedureId, amendmentId } =
                await createSuspendedProcedureWithAmendment("Resume Reused");

            // Act
            const result = await resumeProcedureFromSuspensionAction({
                procedureId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                outcome: resumeProcedureAmendmentOutcome.reused,
                amendmentId,
            });
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.Open);
        });

        it("creates no amendment while one is pending publication", async () => {
            // Arrange
            const { procedureId, amendmentId } =
                await createSuspendedProcedureWithAmendment("Resume Pending");
            await procedureTestingRepository.setStatusAndSubmissionDeadline(
                amendmentId,
                ProcedureStatus.PendingPublication,
                null,
            );

            // Act
            const result = await resumeProcedureFromSuspensionAction({
                procedureId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                outcome: resumeProcedureAmendmentOutcome.pendingPublication,
                amendmentId: null,
            });
            const [procedure, amendment] = await Promise.all([
                procedureTestingRepository.findById(procedureId),
                procedureTestingRepository.findAmendmentByOriginalProcedureId(
                    procedureId,
                ),
            ]);
            expect(procedure?.status).toBe(ProcedureStatus.Open);
            expect(amendment?.id).toBe(amendmentId);
            expect(amendment?.status).toBe(ProcedureStatus.PendingPublication);
        });
    });

    describe("failure", () => {
        it("rejects an open procedure and creates no amendment", async () => {
            // Arrange
            const { procedureId } =
                await createOpenProcedureForOfficer("Resume Open");

            // Act
            const result = await resumeProcedureFromSuspensionAction({
                procedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.procedureResumeRequiresSuspension,
            );
            expect(
                await procedureTestingRepository.findAmendmentByOriginalProcedureId(
                    procedureId,
                ),
            ).toBeNull();
            expect(await countResumeLogEntries(procedureId)).toBe(0);
        });

        it("rejects a migrated procedure awaiting enrichment", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName("Resume Migrated Org"),
                concedentName: uniqueName("Resume Migrated Conc"),
            });
            const { procedureId } = await createMigratedOpenProcedureForOfficer(
                {
                    concessionName: uniqueName("Resume Migrated Concession"),
                    status: ProcedureStatus.Suspended,
                    submissionDeadline: null,
                },
            );

            // Act
            const result = await resumeProcedureFromSuspensionAction({
                procedureId,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                keywords.migratedRecord.errors.awaitingEnrichment,
            );
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.Suspended);
        });

        // The row lock serializes the two: the second re-reads the procedure the
        // first resumed and finds it OPEN. The `@unique` self-FK is the backstop
        // against a second amendment either way.
        it("rejects the second of two simultaneous resumes", async () => {
            // Arrange
            const { procedureId } =
                await createSuspendedProcedureForOfficer("Resume Race");

            // Act
            const [first, second] = await Promise.all([
                resumeProcedureFromSuspensionAction({ procedureId }),
                resumeProcedureFromSuspensionAction({ procedureId }),
            ]);

            // Assert
            const succeeded = first.isSuccess ? first : second;
            const failed = first.isSuccess ? second : first;
            expectSuccessResult(succeeded);
            expectFailureResult(failed, { kind: failureKind.state });
            expect(failed.error.messageKeyword).toBe(
                keywords.procedures.errors.procedureResumeRequiresSuspension,
            );
            const amendment =
                await procedureTestingRepository.findAmendmentByOriginalProcedureId(
                    procedureId,
                );
            expect(amendment?.id).toBe(succeeded.value.amendmentId);
            expect(await countResumeLogEntries(procedureId)).toBe(1);
        });

        it("rolls the resume back when the amendment cannot be created", async () => {
            // Arrange
            const { procedureId } =
                await createSuspendedProcedureForOfficer("Resume Rollback");
            const creationFailure = failure({
                kind: failureKind.state,
                messageKeyword: keywords.procedures.errors.notFound,
            });
            vi.spyOn(AmendmentDecision, "create").mockReturnValue(
                creationFailure,
            );

            // Act
            const result = await resumeProcedureFromSuspensionAction({
                procedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                creationFailure.error.messageKeyword,
            );
            const [procedure, amendment] = await Promise.all([
                procedureTestingRepository.findById(procedureId),
                procedureTestingRepository.findAmendmentByOriginalProcedureId(
                    procedureId,
                ),
            ]);
            expect(procedure?.status).toBe(ProcedureStatus.Suspended);
            expect(procedure?.suspendedAt).not.toBeNull();
            expect(amendment).toBeNull();
            expect(await countResumeLogEntries(procedureId)).toBe(0);
        });
    });
});
