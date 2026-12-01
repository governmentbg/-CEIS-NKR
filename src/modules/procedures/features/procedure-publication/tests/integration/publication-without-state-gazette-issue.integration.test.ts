import { describe, expect, it } from "vitest";

import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import { failureKind } from "@/building-blocks/domain/result";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import { getProcedure } from "../../../procedure/application/get-procedure/get-procedure";
import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import { procedureTestingRepository } from "../../../procedure/tests/integration/procedure-testing-repository";
import { confirmProcedureGazettePublicationAction } from "../../application/confirm-procedure-gazette-publication/confirm-procedure-gazette-publication.action";
import { PublicationFormPublishedOpenProcedureSubmission } from "../../application/domain-event-handlers/publication-form-published-open-procedure-submission";
import { PublicationFormStatusChangedSyncProcedurePublication } from "../../application/domain-event-handlers/publication-form-status-changed-sync-procedure-publication";
import { getProcedureAwaitingGazetteConfirmation } from "../../application/get-procedure-awaiting-gazette-confirmation/get-procedure-awaiting-gazette-confirmation";
import { getProcedureDeferredStateGazetteIssues } from "../../application/get-procedure-deferred-state-gazette-issues/get-procedure-deferred-state-gazette-issues";
import { publishProcedureWithoutStateGazetteIssueAction } from "../../application/publish-procedure-without-state-gazette-issue/publish-procedure-without-state-gazette-issue.action";
import { recordProcedureStateGazetteIssueAction } from "../../application/record-procedure-state-gazette-issue/record-procedure-state-gazette-issue.action";
import { ProcedurePublicationStatus } from "../../domain/procedure-publication-status";
import {
    capturedStatusChangedEvent,
    createPublicationAwaitingConfirmation,
    openPublishedProcedure,
    stateGazetteIssue,
} from "./bgp001-publication-fixture";
import { procedurePublicationTestingRepository } from "./procedure-publication-testing-repository";

async function deliverPublishedEvents(publicationFormId: string) {
    const publishedEvent = capturedStatusChangedEvent(
        publicationFormId,
        PublicationFormStatus.Published,
    );
    await PublicationFormStatusChangedSyncProcedurePublication.handle(
        publishedEvent,
    );
    await PublicationFormPublishedOpenProcedureSubmission.handle(
        publishedEvent,
    );
}

async function openProcedureWithoutStateGazetteIssue() {
    const publication = await createPublicationAwaitingConfirmation();
    expectSuccessResult(
        await publishProcedureWithoutStateGazetteIssueAction({
            procedurePublicationId: publication.procedurePublicationId,
        }),
    );
    await deliverPublishedEvents(publication.publicationFormId);

    return publication;
}

describe("publishProcedureWithoutStateGazetteIssueAction for a bg:bgp001 notice", () => {
    describe("success", () => {
        it("publishes the notice without its issue, opens the procedure and lists the issue as still owed", async () => {
            // Arrange
            const publication = await createPublicationAwaitingConfirmation();

            // Act
            const result = await publishProcedureWithoutStateGazetteIssueAction(
                { procedurePublicationId: publication.procedurePublicationId },
            );

            // Assert
            expectSuccessResult(result);
            await deliverPublishedEvents(publication.publicationFormId);

            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    publication.procedurePublicationId,
                );
            expect(link?.status).toBe(ProcedurePublicationStatus.Published);
            expect(link?.stateGazetteIssueNumber).toBeNull();
            expect(link?.stateGazetteIssueDate).toBeNull();
            expect(link?.stateGazetteIssueDeferredAt).not.toBeNull();
            expect(link?.publishedAt).toEqual(
                link?.stateGazetteIssueDeferredAt,
            );
            expect(link?.publicationNumber).not.toBeNull();

            const form =
                await procedurePublicationTestingRepository.findFormById(
                    publication.publicationFormId,
                );
            expect(form?.status).toBe(PublicationFormStatus.Published);

            const procedure = await procedureTestingRepository.findById(
                publication.procedureId,
            );
            expect(procedure?.status).toBe(ProcedureStatus.Open);

            expect(
                await getProcedureDeferredStateGazetteIssues(
                    publication.procedureId,
                ),
            ).toEqual([
                {
                    procedurePublicationId: publication.procedurePublicationId,
                    isCorrigendum: false,
                    publicationNumber: link?.publicationNumber,
                    deferredAt: link?.stateGazetteIssueDeferredAt,
                },
            ]);

            const logEntry =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.publishProcedureWithoutGazetteIssue,
                        contextKey: "procedurePublicationId",
                        contextValue: publication.procedurePublicationId,
                    },
                );
            expect(logEntry?.moduleType).toBe(
                applicationLogModuleType.procedure,
            );
            expect(logEntry?.context).toEqual({
                procedureId: publication.procedureId,
                procedurePublicationId: publication.procedurePublicationId,
            });
        });

        it("stops offering the confirmation before the queued handler opens the procedure", async () => {
            // Arrange
            const publication = await createPublicationAwaitingConfirmation();
            expectSuccessResult(
                await publishProcedureWithoutStateGazetteIssueAction({
                    procedurePublicationId: publication.procedurePublicationId,
                }),
            );
            const procedure = await getProcedure(publication.procedureId);
            if (!procedure) {
                throw new Error("Expected the procedure to exist.");
            }

            // Act
            const awaiting =
                await getProcedureAwaitingGazetteConfirmation(procedure);

            // Assert
            expect(procedure.status).toBe(ProcedureStatus.PendingPublication);
            expect(awaiting).toBeNull();
        });
    });

    describe("failure", () => {
        it("refuses a confirmation of a notice already published without its issue", async () => {
            // Arrange
            const publication = await createPublicationAwaitingConfirmation();
            expectSuccessResult(
                await publishProcedureWithoutStateGazetteIssueAction({
                    procedurePublicationId: publication.procedurePublicationId,
                }),
            );

            // Act
            const result = await confirmProcedureGazettePublicationAction({
                procedurePublicationId: publication.procedurePublicationId,
                stateGazetteIssueNumber: stateGazetteIssue.number,
                stateGazetteIssueDate: stateGazetteIssue.date,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    publication.procedurePublicationId,
                );
            expect(link?.stateGazetteIssueNumber).toBeNull();
        });
    });
});

describe("recordProcedureStateGazetteIssueAction for a bg:bgp001 notice", () => {
    describe("success", () => {
        it("records the issue of a notice published without one and stops listing it as owed", async () => {
            // Arrange
            const publication = await openProcedureWithoutStateGazetteIssue();

            // Act
            const result = await recordProcedureStateGazetteIssueAction({
                procedurePublicationId: publication.procedurePublicationId,
                stateGazetteIssueNumber: stateGazetteIssue.number,
                stateGazetteIssueDate: stateGazetteIssue.date,
            });

            // Assert
            expectSuccessResult(result);
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    publication.procedurePublicationId,
                );
            expect(link?.stateGazetteIssueNumber).toBe(
                stateGazetteIssue.number,
            );
            expect(link?.stateGazetteIssueDate).toEqual(stateGazetteIssue.date);
            expect(
                await getProcedureDeferredStateGazetteIssues(
                    publication.procedureId,
                ),
            ).toEqual([]);

            const logEntry =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.recordProcedureGazetteIssue,
                        contextKey: "procedurePublicationId",
                        contextValue: publication.procedurePublicationId,
                    },
                );
            expect(logEntry?.context).toEqual({
                procedureId: publication.procedureId,
                procedurePublicationId: publication.procedurePublicationId,
                stateGazetteIssueNumber: stateGazetteIssue.number,
            });
        });
    });

    describe("failure", () => {
        it("refuses a second recording of the issue", async () => {
            // Arrange
            const publication = await openProcedureWithoutStateGazetteIssue();
            expectSuccessResult(
                await recordProcedureStateGazetteIssueAction({
                    procedurePublicationId: publication.procedurePublicationId,
                    stateGazetteIssueNumber: stateGazetteIssue.number,
                    stateGazetteIssueDate: stateGazetteIssue.date,
                }),
            );

            // Act
            const result = await recordProcedureStateGazetteIssueAction({
                procedurePublicationId: publication.procedurePublicationId,
                stateGazetteIssueNumber: "бр. 63 от 2026 г.",
                stateGazetteIssueDate: stateGazetteIssue.date,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    publication.procedurePublicationId,
                );
            expect(link?.stateGazetteIssueNumber).toBe(
                stateGazetteIssue.number,
            );
        });

        it("refuses a notice that was confirmed with its issue", async () => {
            // Arrange
            const publication = await openPublishedProcedure();

            // Act
            const result = await recordProcedureStateGazetteIssueAction({
                procedurePublicationId: publication.procedurePublicationId,
                stateGazetteIssueNumber: "бр. 63 от 2026 г.",
                stateGazetteIssueDate: stateGazetteIssue.date,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    publication.procedurePublicationId,
                );
            expect(link?.stateGazetteIssueNumber).toBe(
                stateGazetteIssue.number,
            );
        });
    });
});
