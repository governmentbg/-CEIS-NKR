import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import * as applicationLog from "@/building-blocks/application-log";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import * as database from "@/building-blocks/infrastructure/database";
import { publicationFormService } from "@/building-blocks/publication-forms-shared";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { ConcessionStatus } from "../../../concession/domain/concession-status";
import { publishConcessionWithoutStateGazetteIssue } from "../../application/publish-concession-without-state-gazette-issue/publish-concession-without-state-gazette-issue";
import { ConcessionPublicationStatus } from "../../domain/concession-publication-status";
import { concessionPublicationRepository } from "../../infrastructure/concession-publication-repository";
import {
    buildConcession,
    buildConcessionPublication,
} from "./concession-publication-fixtures";

const writeLogMock = vi.fn();
let findByIdForUpdateMock: MockInstance<
    typeof concessionPublicationRepository.findByIdForUpdate
>;
let stampStateGazetteIssueDeferralMock: MockInstance<
    typeof concessionPublicationRepository.stampStateGazetteIssueDeferral
>;
let confirmPublicationMock: MockInstance<
    typeof publicationFormService.confirmPublication
>;

const now = new Date("2026-10-16T09:30:00.000Z");

function awaitingPublication() {
    return buildConcessionPublication({
        status: ConcessionPublicationStatus.Submitted,
    });
}

function pendingConcession() {
    return buildConcession({ status: ConcessionStatus.PendingPublication });
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
    writeLogMock.mockReset();
    vi.spyOn(
        applicationLog,
        "prepareCurrentUserOperationLog",
    ).mockResolvedValue(writeLogMock);
    vi.spyOn(database, "executeInTransactionForResult").mockImplementation(
        async (operation) => operation(),
    );
    vi.spyOn(
        publicationFormService,
        "awaitsPublicationConfirmation",
    ).mockReturnValue(true);
    findByIdForUpdateMock = vi.spyOn(
        concessionPublicationRepository,
        "findByIdForUpdate",
    );
    stampStateGazetteIssueDeferralMock = vi
        .spyOn(
            concessionPublicationRepository,
            "stampStateGazetteIssueDeferral",
        )
        .mockResolvedValue(undefined);
    confirmPublicationMock = vi
        .spyOn(publicationFormService, "confirmPublication")
        .mockResolvedValue(success());
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe("publishConcessionWithoutStateGazetteIssue", () => {
    describe("success", () => {
        it("defers the issue on the locked notice, confirms the form and logs the publication", async () => {
            // Arrange
            const concession = pendingConcession();
            const concessionPublication = awaitingPublication();
            findByIdForUpdateMock.mockResolvedValue(concessionPublication);

            // Act
            const result = await publishConcessionWithoutStateGazetteIssue({
                concessionPublication,
                concession,
            });

            // Assert
            expectSuccessResult(result);
            expect(findByIdForUpdateMock).toHaveBeenCalledWith(
                concessionPublication.id,
            );
            expect(concessionPublication.stateGazetteIssueDeferredAt).toEqual(
                now,
            );
            expect(stampStateGazetteIssueDeferralMock).toHaveBeenCalledWith(
                concessionPublication,
            );
            expect(confirmPublicationMock).toHaveBeenCalledWith(
                concessionPublication.publicationFormId,
                { publishedAt: now },
            );
            expect(writeLogMock).toHaveBeenCalledWith({
                concessionId: concession.id,
                concessionPublicationId: concessionPublication.id,
            });
        });
    });

    describe("failure", () => {
        it("refuses a concession no longer pending publication without taking the lock", async () => {
            // Arrange
            const concession = buildConcession({
                status: ConcessionStatus.Open,
            });
            const concessionPublication = awaitingPublication();

            // Act
            const result = await publishConcessionWithoutStateGazetteIssue({
                concessionPublication,
                concession,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.concessions.errors.publicationNotAwaitingConfirmation,
            );
            expect(findByIdForUpdateMock).not.toHaveBeenCalled();
            expect(confirmPublicationMock).not.toHaveBeenCalled();
        });

        it("reports the notice as not awaiting confirmation when it no longer exists under its lock", async () => {
            // Arrange
            const concessionPublication = awaitingPublication();
            findByIdForUpdateMock.mockResolvedValue(null);

            // Act
            const result = await publishConcessionWithoutStateGazetteIssue({
                concessionPublication,
                concession: pendingConcession(),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(stampStateGazetteIssueDeferralMock).not.toHaveBeenCalled();
            expect(confirmPublicationMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });

        it("refuses a notice already published without its issue by the time the lock is taken", async () => {
            // Arrange
            const concessionPublication = awaitingPublication();
            const lockedPublication = buildConcessionPublication({
                id: concessionPublication.id,
                status: ConcessionPublicationStatus.Submitted,
                stateGazetteIssueDeferredAt: new Date(
                    "2026-10-16T09:29:00.000Z",
                ),
            });
            findByIdForUpdateMock.mockResolvedValue(lockedPublication);

            // Act
            const result = await publishConcessionWithoutStateGazetteIssue({
                concessionPublication,
                concession: pendingConcession(),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.concessions.errors.publicationNotAwaitingConfirmation,
            );
            expect(stampStateGazetteIssueDeferralMock).not.toHaveBeenCalled();
            expect(confirmPublicationMock).not.toHaveBeenCalled();
        });

        it("returns the confirmation failure without logging", async () => {
            // Arrange
            const concessionPublication = awaitingPublication();
            findByIdForUpdateMock.mockResolvedValue(concessionPublication);
            const notFound = failure({
                kind: failureKind.notFound,
                messageKeyword: "publication-form.not-found",
            });
            confirmPublicationMock.mockResolvedValue(notFound);

            // Act
            const result = await publishConcessionWithoutStateGazetteIssue({
                concessionPublication,
                concession: pendingConcession(),
            });

            // Assert
            expect(result).toBe(notFound);
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });
});
