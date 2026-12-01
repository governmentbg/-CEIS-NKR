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
import { ConcessionStatus } from "../../../concession/domain/concession-status";
import { concessionRepository } from "../../../concession/infrastructure/concession-repository";
import { confirmConcessionGazettePublicationAction } from "../../application/confirm-concession-gazette-publication/confirm-concession-gazette-publication.action";
import { getConcessionAwaitingGazetteConfirmation } from "../../application/get-concession-awaiting-gazette-confirmation/get-concession-awaiting-gazette-confirmation";
import { getConcessionDeferredStateGazetteIssues } from "../../application/get-concession-deferred-state-gazette-issues/get-concession-deferred-state-gazette-issues";
import { publishConcessionWithoutStateGazetteIssueAction } from "../../application/publish-concession-without-state-gazette-issue/publish-concession-without-state-gazette-issue.action";
import { recordConcessionStateGazetteIssueAction } from "../../application/record-concession-state-gazette-issue/record-concession-state-gazette-issue.action";
import { concessionPublicationTestingRepository } from "./concession-publication-testing-repository";
import {
    createSubmittedZkConcession,
    deliverPublishedEvents,
    openZkConcession,
    stateGazetteIssue,
} from "./zk-gazette-publication-fixture";

async function openZkConcessionWithoutStateGazetteIssue(namePrefix: string) {
    const publication = await createSubmittedZkConcession(namePrefix);
    expectSuccessResult(
        await publishConcessionWithoutStateGazetteIssueAction({
            concessionPublicationId: publication.concessionPublicationId,
        }),
    );
    await deliverPublishedEvents(publication.publicationFormId);

    return publication;
}

describe("publishConcessionWithoutStateGazetteIssueAction", {
    timeout: 240_000,
}, () => {
    describe("success", () => {
        it("publishes the notice without its issue, opens the concession and lists the issue as still owed", async () => {
            // Arrange
            const { concessionId, concessionPublicationId, publicationFormId } =
                await createSubmittedZkConcession("NoGazetteConc");

            // Act
            const result =
                await publishConcessionWithoutStateGazetteIssueAction({
                    concessionPublicationId,
                });

            // Assert
            expectSuccessResult(result);
            await deliverPublishedEvents(publicationFormId);

            const link =
                await concessionPublicationTestingRepository.findStateGazetteById(
                    concessionPublicationId,
                );
            expect(link?.stateGazetteIssueNumber).toBeNull();
            expect(link?.stateGazetteIssueDate).toBeNull();
            expect(link?.stateGazetteIssueDeferredAt).not.toBeNull();
            expect(link?.publishedAt).toEqual(
                link?.stateGazetteIssueDeferredAt,
            );
            expect(link?.publicationNumber).not.toBeNull();

            const form =
                await concessionPublicationTestingRepository.findFormStatusById(
                    publicationFormId,
                );
            expect(form?.status).toBe(PublicationFormStatus.Published);

            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Open);
            expect(concession?.publicationNumber).not.toBeNull();

            expect(
                await getConcessionDeferredStateGazetteIssues(concessionId),
            ).toEqual([
                {
                    concessionPublicationId,
                    isAmendmentNotice: false,
                    publicationNumber: link?.publicationNumber,
                    deferredAt: link?.stateGazetteIssueDeferredAt,
                },
            ]);

            const logEntry =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.publishConcessionWithoutGazetteIssue,
                        contextKey: "concessionPublicationId",
                        contextValue: concessionPublicationId,
                    },
                );
            expect(logEntry?.moduleType).toBe(
                applicationLogModuleType.concession,
            );
            expect(logEntry?.context).toEqual({
                concessionId,
                concessionPublicationId,
            });
        });

        it("stops offering the confirmation before the queued handler opens the concession", async () => {
            // Arrange
            const { concessionId, concessionPublicationId } =
                await createSubmittedZkConcession("NoGazetteWindow");
            expectSuccessResult(
                await publishConcessionWithoutStateGazetteIssueAction({
                    concessionPublicationId,
                }),
            );
            const concession =
                await concessionRepository.findById(concessionId);
            if (!concession) {
                throw new Error("Expected the concession to exist.");
            }

            // Act
            const awaiting =
                await getConcessionAwaitingGazetteConfirmation(concession);

            // Assert
            expect(concession.status).toBe(ConcessionStatus.PendingPublication);
            expect(awaiting).toBeNull();
        });
    });

    describe("failure", () => {
        it("refuses a confirmation of a notice already published without its issue", async () => {
            // Arrange
            const { concessionPublicationId } =
                await createSubmittedZkConcession("NoGazetteThenConfirm");
            expectSuccessResult(
                await publishConcessionWithoutStateGazetteIssueAction({
                    concessionPublicationId,
                }),
            );

            // Act
            const result = await confirmConcessionGazettePublicationAction({
                concessionPublicationId,
                stateGazetteIssueNumber: stateGazetteIssue.number,
                stateGazetteIssueDate: stateGazetteIssue.date,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const link =
                await concessionPublicationTestingRepository.findStateGazetteById(
                    concessionPublicationId,
                );
            expect(link?.stateGazetteIssueNumber).toBeNull();
        });
    });
});

describe("recordConcessionStateGazetteIssueAction", {
    timeout: 240_000,
}, () => {
    describe("success", () => {
        it("records the issue of a notice published without one and stops listing it as owed", async () => {
            // Arrange
            const { concessionId, concessionPublicationId } =
                await openZkConcessionWithoutStateGazetteIssue(
                    "RecordGazetteConc",
                );

            // Act
            const result = await recordConcessionStateGazetteIssueAction({
                concessionPublicationId,
                stateGazetteIssueNumber: stateGazetteIssue.number,
                stateGazetteIssueDate: stateGazetteIssue.date,
            });

            // Assert
            expectSuccessResult(result);
            const link =
                await concessionPublicationTestingRepository.findStateGazetteById(
                    concessionPublicationId,
                );
            expect(link?.stateGazetteIssueNumber).toBe(
                stateGazetteIssue.number,
            );
            expect(link?.stateGazetteIssueDate).toEqual(stateGazetteIssue.date);
            expect(
                await getConcessionDeferredStateGazetteIssues(concessionId),
            ).toEqual([]);

            const logEntry =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.recordConcessionGazetteIssue,
                        contextKey: "concessionPublicationId",
                        contextValue: concessionPublicationId,
                    },
                );
            expect(logEntry?.context).toEqual({
                concessionId,
                concessionPublicationId,
                stateGazetteIssueNumber: stateGazetteIssue.number,
            });
        });
    });

    describe("failure", () => {
        it("refuses a second recording of the issue", async () => {
            // Arrange
            const { concessionPublicationId } =
                await openZkConcessionWithoutStateGazetteIssue(
                    "RecordGazetteTwice",
                );
            expectSuccessResult(
                await recordConcessionStateGazetteIssueAction({
                    concessionPublicationId,
                    stateGazetteIssueNumber: stateGazetteIssue.number,
                    stateGazetteIssueDate: stateGazetteIssue.date,
                }),
            );

            // Act
            const result = await recordConcessionStateGazetteIssueAction({
                concessionPublicationId,
                stateGazetteIssueNumber: "бр. 63 от 2026 г.",
                stateGazetteIssueDate: stateGazetteIssue.date,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const link =
                await concessionPublicationTestingRepository.findStateGazetteById(
                    concessionPublicationId,
                );
            expect(link?.stateGazetteIssueNumber).toBe(
                stateGazetteIssue.number,
            );
        });

        it("refuses a notice that was confirmed with its issue", async () => {
            // Arrange
            const { concessionPublicationId } = await openZkConcession(
                "RecordGazetteConfirmed",
            );

            // Act
            const result = await recordConcessionStateGazetteIssueAction({
                concessionPublicationId,
                stateGazetteIssueNumber: "бр. 63 от 2026 г.",
                stateGazetteIssueDate: stateGazetteIssue.date,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const link =
                await concessionPublicationTestingRepository.findStateGazetteById(
                    concessionPublicationId,
                );
            expect(link?.stateGazetteIssueNumber).toBe(
                stateGazetteIssue.number,
            );
        });
    });
});
