import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { createConcedent } from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { openingDecisionTestingRepository } from "../../../opening-decision/tests/integration/opening-decision-testing-repository";
import { createTerminationDecisionAction } from "../../../termination-decision/application/create-termination-decision/create-termination-decision.action";
import { deleteTerminationDecisionAction } from "../../../termination-decision/application/delete-termination-decision/delete-termination-decision.action";
import { NewProcedureOpeningNoticeType } from "../../../termination-decision/domain/new-procedure-opening-notice-type";
import { RepeatProcedureConditionType } from "../../../termination-decision/domain/repeat-procedure-condition-type";
import { TerminationDecisionType } from "../../../termination-decision/domain/termination-decision-type";
import {
    createLiveProcedureWithTerminationDecision,
    type LiveProcedureWithTerminationDecision,
    reachReadyForApproval,
    reachSigned,
} from "../../../termination-decision/tests/integration/termination-decision-initial-data-factory";
import { getProcedureBasicData } from "../../application/get-procedure-basic-data/get-procedure-basic-data";
import { terminateProcedureUseCase } from "../../application/terminate-procedure/terminate-procedure";
import { terminateProcedureAction } from "../../application/terminate-procedure/terminate-procedure.action";
import type { Procedure } from "../../domain/procedure";
import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureRepository } from "../../infrastructure/procedure-repository";
import { procedureTestingRepository } from "./procedure-testing-repository";

function createLiveProcedure(
    label: string,
    options: { readonly withCompleteBasicData?: boolean } = {},
): Promise<LiveProcedureWithTerminationDecision> {
    return createLiveProcedureWithTerminationDecision({
        organizationName: uniqueName(`Terminate ${label} Muni`),
        concedentName: uniqueName(`Terminate ${label} Concedent`),
        concessionName: uniqueName(`Terminate ${label} Concession`),
        withCompleteBasicData: options.withCompleteBasicData,
    });
}

type ProcedureRow = NonNullable<
    Awaited<ReturnType<typeof procedureTestingRepository.findById>>
>;

// Projects a persisted procedure onto only the basic-data columns a repeat is
// expected to inherit — dropping its own id, the reset-to-DRAFT status, the
// self-FK back to the procedure it repeats, the submission deadline it must
// set anew and the audit stamps. Comparing this projection of the repeat
// against the terminated procedure proves the whole step was carried over, and
// stays honest if new columns are added later. `estimatedValueEur` is
// normalized off Prisma's Decimal so equal amounts compare equal.
function inheritedBasicData(row: ProcedureRow) {
    const {
        id: _id,
        status: _status,
        repeatOfProcedureId: _repeatOfProcedureId,
        submissionDeadline: _submissionDeadline,
        finishedAt: _finishedAt,
        createdAt: _createdAt,
        updatedAt: _updatedAt,
        createdByUserId: _createdByUserId,
        updatedByUserId: _updatedByUserId,
        estimatedValueEur,
        ...basicDataFields
    } = row;

    return {
        ...basicDataFields,
        estimatedValueEur: estimatedValueEur?.toString() ?? null,
    };
}

describe("terminateProcedureAction", { timeout: 180_000 }, () => {
    describe("success", () => {
        it.each([ProcedureStatus.Open, ProcedureStatus.Suspended])(
            "terminates a procedure in %s",
            async (status) => {
                // Arrange
                const { procedureId, terminationDecisionId } =
                    await createLiveProcedure(`From-${status}`);
                await reachSigned(terminationDecisionId);
                await procedureTestingRepository.setStatusAndSubmissionDeadline(
                    procedureId,
                    status,
                    null,
                );

                // Act
                const result = await terminateProcedureAction({ procedureId });

                // Assert
                expectSuccessResult(result);
                expect(result.value.repeatProcedureId).toBeNull();
                const persisted =
                    await procedureTestingRepository.findById(procedureId);
                expect(persisted?.status).toBe(ProcedureStatus.Terminated);
                expect(persisted?.finishedAt).not.toBeNull();
                expect(persisted?.suspendedAt).toBeNull();
            },
        );

        it("creates a repeat procedure carrying the same name, threshold and registry file number", async () => {
            // Arrange
            const {
                procedureId,
                organizationId,
                publicationNumber,
                terminationDecisionId,
            } = await createLiveProcedure("Repeat");
            await reachSigned(terminationDecisionId, {
                terminationDecisionType:
                    TerminationDecisionType.TerminateAndRepeatProcedure,
                repeatProcedureConditionType:
                    RepeatProcedureConditionType.SameConditionsExceptDeadlines,
            });
            const original =
                await procedureTestingRepository.findById(procedureId);

            // Act
            const result = await terminateProcedureAction({ procedureId });

            // Assert
            expectSuccessResult(result);
            const repeatProcedureId = result.value.repeatProcedureId;
            expect(repeatProcedureId).not.toBeNull();
            expect(repeatProcedureId).not.toBe(procedureId);

            const terminated =
                await procedureTestingRepository.findById(procedureId);
            expect(terminated?.status).toBe(ProcedureStatus.Terminated);

            const repeat = await procedureTestingRepository.findById(
                repeatProcedureId as string,
            );
            expect(repeat?.status).toBe(ProcedureStatus.Draft);
            expect(repeat?.concessionName).toBe(original?.concessionName);
            expect(repeat?.isAboveEuropeanThreshold).toBe(
                original?.isAboveEuropeanThreshold,
            );
            expect(repeat?.concedentOrganizationId).toBe(organizationId);
            expect(repeat?.amendmentOfProcedureId).toBeNull();

            // The repeat continues the terminated procedure's registry file, so
            // both rows carry the same number and the repeat records which
            // procedure it repeats.
            expect(repeat?.repeatOfProcedureId).toBe(procedureId);
            expect(terminated?.batch?.publicationNumber).toBe(
                publicationNumber,
            );
            expect(repeat?.batch?.publicationNumber).toBe(publicationNumber);
            const repeatBasicData = await getProcedureBasicData(
                repeatProcedureId as string,
            );
            expect(repeatBasicData?.publicationNumber).toBe(publicationNumber);

            // A repeat is opened by the decision that terminated its
            // predecessor, so it gets no opening decision of its own.
            expect(
                await openingDecisionTestingRepository.findByProcedureId(
                    repeatProcedureId as string,
                ),
            ).toBeNull();
        });

        it("carries the terminated procedure's basic data over to the repeat", async () => {
            // Arrange
            const { procedureId, terminationDecisionId } =
                await createLiveProcedure("RepeatBasicData", {
                    withCompleteBasicData: true,
                });
            await reachSigned(terminationDecisionId, {
                terminationDecisionType:
                    TerminationDecisionType.TerminateAndRepeatProcedure,
                repeatProcedureConditionType:
                    RepeatProcedureConditionType.SameConditionsExceptDeadlines,
            });

            // Act
            const result = await terminateProcedureAction({ procedureId });

            // Assert
            expectSuccessResult(result);
            const [terminated, repeat] = await Promise.all([
                procedureTestingRepository.findById(procedureId),
                procedureTestingRepository.findById(
                    result.value.repeatProcedureId as string,
                ),
            ]);
            if (!terminated || !repeat) {
                throw new Error(
                    "Expected both the terminated procedure and its repeat to be persisted.",
                );
            }
            expect(inheritedBasicData(repeat)).toEqual(
                inheritedBasicData(terminated),
            );

            // The deadlines are the one thing a repeat does not inherit: the
            // terminated procedure's has run out, and the concedent sets a new
            // one before publishing.
            expect(terminated.submissionDeadline).not.toBeNull();
            expect(repeat.submissionDeadline).toBeNull();
        });

        it("records the termination in the procedure's audit trail", async () => {
            // Arrange
            const { procedureId, terminationDecisionId, employeeUserId } =
                await createLiveProcedure("Audited");
            await reachSigned(terminationDecisionId);

            // Act
            const result = await terminateProcedureAction({ procedureId });

            // Assert
            expectSuccessResult(result);
            const auditEntries =
                await procedureTestingRepository.findAuditEntries(procedureId);
            const statusChange = auditEntries.find((entry) =>
                (
                    entry.changes as Array<{
                        property: string;
                        newValue: unknown;
                    }>
                ).some(
                    (change) =>
                        change.property === "status" &&
                        change.newValue === ProcedureStatus.Terminated,
                ),
            );
            expect(statusChange).toBeDefined();
            expect(statusChange?.executedByUserId).toBe(employeeUserId);
            const persisted =
                await procedureTestingRepository.findById(procedureId);
            expect(persisted?.updatedByUserId).toBe(employeeUserId);
        });

        it("terminates a repeat procedure with a further repeat that continues the same registry file", async () => {
            // Arrange
            const { procedureId, publicationNumber, terminationDecisionId } =
                await createLiveProcedure("RepeatOfRepeat");
            await reachSigned(terminationDecisionId, {
                terminationDecisionType:
                    TerminationDecisionType.TerminateAndRepeatProcedure,
                repeatProcedureConditionType:
                    RepeatProcedureConditionType.SameConditionsExceptDeadlines,
            });
            const firstTermination = await terminateProcedureAction({
                procedureId,
            });
            expectSuccessResult(firstTermination);
            const firstRepeatId = firstTermination.value
                .repeatProcedureId as string;
            await procedureTestingRepository.markOpenForSubmission(
                firstRepeatId,
            );
            const secondDecision = await createTerminationDecisionAction({
                procedureId: firstRepeatId,
            });
            expectSuccessResult(secondDecision);
            await reachSigned(secondDecision.value.terminationDecisionId, {
                terminationDecisionType:
                    TerminationDecisionType.TerminateAndRepeatProcedure,
                repeatProcedureConditionType:
                    RepeatProcedureConditionType.SameConditionsExceptDeadlines,
            });

            // Act
            const result = await terminateProcedureAction({
                procedureId: firstRepeatId,
            });

            // Assert
            expectSuccessResult(result);
            const secondRepeatId = result.value.repeatProcedureId;
            expect(secondRepeatId).not.toBeNull();
            const secondRepeat = await procedureTestingRepository.findById(
                secondRepeatId as string,
            );

            // Each repeat anchors to the procedure it directly repeats, so the
            // chain extends instead of colliding on the first procedure.
            expect(secondRepeat?.repeatOfProcedureId).toBe(firstRepeatId);
            expect(secondRepeat?.batch?.publicationNumber).toBe(
                publicationNumber,
            );
            const firstRepeat =
                await procedureTestingRepository.findById(firstRepeatId);
            expect(firstRepeat?.status).toBe(ProcedureStatus.Terminated);
            expect(firstRepeat?.repeatOfProcedureId).toBe(procedureId);
        });

        it("does not create a repeat procedure for a terminate-and-new-procedure decision", async () => {
            // Arrange
            const { procedureId, terminationDecisionId } =
                await createLiveProcedure("NewProcedure");
            await reachSigned(terminationDecisionId, {
                terminationDecisionType:
                    TerminationDecisionType.TerminateAndNewProcedure,
                newProcedureConcessionName: uniqueName("Нова концесия"),
                newProcedureOpeningNoticeType:
                    NewProcedureOpeningNoticeType.NationalNotice,
                hasContractEntryConditions: false,
            });

            // Act
            const result = await terminateProcedureAction({ procedureId });

            // Assert
            expectSuccessResult(result);
            expect(result.value.repeatProcedureId).toBeNull();
        });
    });

    describe("failure", () => {
        it("rejects a procedure whose termination decision is not signed", async () => {
            // Arrange
            const { procedureId, terminationDecisionId } =
                await createLiveProcedure("Unsigned");
            await reachReadyForApproval(terminationDecisionId);

            // Act
            const result = await terminateProcedureAction({ procedureId });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.terminationDecisionNotSigned,
            );
            const persisted =
                await procedureTestingRepository.findById(procedureId);
            expect(persisted?.status).toBe(ProcedureStatus.Open);
        });

        it("rejects a procedure without a termination decision", async () => {
            // Arrange
            const { procedureId, terminationDecisionId } =
                await createLiveProcedure("NoDecision");
            const deleteResult = await deleteTerminationDecisionAction({
                terminationDecisionId,
            });
            expectSuccessResult(deleteResult);

            // Act
            const result = await terminateProcedureAction({ procedureId });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.terminationDecisionNotFound,
            );
        });

        it("rejects a procedure that is already terminated", async () => {
            // Arrange
            const { procedureId, terminationDecisionId } =
                await createLiveProcedure("AlreadyTerminated");
            await reachSigned(terminationDecisionId);
            const first = await terminateProcedureAction({ procedureId });
            expectSuccessResult(first);

            // Act
            const result = await terminateProcedureAction({ procedureId });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.procedureNotTerminable,
            );
        });

        it("rejects a termination whose procedure changed status after it was loaded", async () => {
            // Arrange — a lost race cannot be produced through the Server
            // Action, which reloads the procedure, so the use case is handed the
            // entity that a concurrent transition has already made stale.
            const { procedureId, terminationDecisionId } =
                await createLiveProcedure("LostRace");
            await reachSigned(terminationDecisionId);
            const staleProcedure =
                await procedureRepository.findById(procedureId);
            expect(staleProcedure).not.toBeNull();
            await procedureTestingRepository.setStatusAndSubmissionDeadline(
                procedureId,
                ProcedureStatus.Suspended,
                null,
            );

            // Act
            const result = await terminateProcedureUseCase(
                staleProcedure as Procedure,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.procedureNotTerminable,
            );
            const persisted =
                await procedureTestingRepository.findById(procedureId);
            expect(persisted?.status).toBe(ProcedureStatus.Suspended);
        });

        it("forbids an officer from another organization and leaves the procedure open", async () => {
            // Arrange
            const { procedureId, terminationDecisionId } =
                await createLiveProcedure("Foreign");
            await reachSigned(terminationDecisionId);
            await createConcedent({
                organizationName: uniqueName("Terminate Outsider Muni"),
                concedentName: uniqueName("Terminate Outsider Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                terminateProcedureAction({ procedureId }),
            ).rejects.toThrow();
            const persisted =
                await procedureTestingRepository.findById(procedureId);
            expect(persisted?.status).toBe(ProcedureStatus.Open);
        });
    });
});
