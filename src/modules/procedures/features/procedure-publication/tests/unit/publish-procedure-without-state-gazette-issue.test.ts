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
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import * as database from "@/building-blocks/infrastructure/database";
import { publicationFormService } from "@/building-blocks/publication-forms-shared";
import { BgPublicationFormKey } from "@/building-blocks/publication-forms-shared/domain";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import type { Procedure } from "../../../procedure";
import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import { publishProcedureWithoutStateGazetteIssue } from "../../application/publish-procedure-without-state-gazette-issue/publish-procedure-without-state-gazette-issue";
import { ProcedurePublication } from "../../domain/procedure-publication";
import { ProcedurePublicationStatus } from "../../domain/procedure-publication-status";
import { procedurePublicationRepository } from "../../infrastructure/procedure-publication-repository";

const writeLogMock = vi.fn();
let findByIdForUpdateMock: MockInstance<
    typeof procedurePublicationRepository.findByIdForUpdate
>;
let stampStateGazetteIssueDeferralMock: MockInstance<
    typeof procedurePublicationRepository.stampStateGazetteIssueDeferral
>;
let confirmPublicationMock: MockInstance<
    typeof publicationFormService.confirmPublication
>;

const now = new Date("2026-10-16T09:30:00.000Z");
const procedureId = createUuid();
const pendingProcedure = {
    id: procedureId,
    status: ProcedureStatus.PendingPublication,
} as unknown as Procedure;

function submittedOpeningNotice(): ProcedurePublication {
    const result = ProcedurePublication.create({
        procedureId,
        publicationFormId: createUuid(),
        formKey: BgPublicationFormKey.ProcedureOpeningNotice,
        isRepeat: false,
        isAboveEuropeanThreshold: false,
        regimes: [],
    });
    expectSuccessResult(result);
    result.value.syncStatus(ProcedurePublicationStatus.Submitted);

    return result.value;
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
        procedurePublicationRepository,
        "findByIdForUpdate",
    );
    stampStateGazetteIssueDeferralMock = vi
        .spyOn(procedurePublicationRepository, "stampStateGazetteIssueDeferral")
        .mockResolvedValue(undefined);
    confirmPublicationMock = vi
        .spyOn(publicationFormService, "confirmPublication")
        .mockResolvedValue(success());
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe("publishProcedureWithoutStateGazetteIssue", () => {
    describe("success", () => {
        it("defers the issue on the locked notice, confirms the form and logs the publication", async () => {
            // Arrange
            const procedurePublication = submittedOpeningNotice();
            findByIdForUpdateMock.mockResolvedValue(procedurePublication);

            // Act
            const result = await publishProcedureWithoutStateGazetteIssue({
                procedurePublicationId: procedurePublication.id,
                procedure: pendingProcedure,
            });

            // Assert
            expectSuccessResult(result);
            expect(findByIdForUpdateMock).toHaveBeenCalledWith(
                procedurePublication.id,
            );
            expect(procedurePublication.stateGazetteIssueDeferredAt).toEqual(
                now,
            );
            expect(stampStateGazetteIssueDeferralMock).toHaveBeenCalledWith(
                procedurePublication,
            );
            expect(confirmPublicationMock).toHaveBeenCalledWith(
                procedurePublication.publicationFormId,
                { publishedAt: now },
            );
            expect(writeLogMock).toHaveBeenCalledWith({
                procedureId,
                procedurePublicationId: procedurePublication.id,
            });
        });
    });

    describe("failure", () => {
        it("reports a publication that no longer exists", async () => {
            // Arrange
            const procedurePublicationId = createUuid();
            findByIdForUpdateMock.mockResolvedValue(null);

            // Act
            const result = await publishProcedureWithoutStateGazetteIssue({
                procedurePublicationId,
                procedure: pendingProcedure,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(stampStateGazetteIssueDeferralMock).not.toHaveBeenCalled();
            expect(confirmPublicationMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });

        it("refuses a notice already published without its issue", async () => {
            // Arrange
            const procedurePublication = submittedOpeningNotice();
            expectSuccessResult(
                procedurePublication.deferStateGazetteIssue(now),
            );
            findByIdForUpdateMock.mockResolvedValue(procedurePublication);

            // Act
            const result = await publishProcedureWithoutStateGazetteIssue({
                procedurePublicationId: procedurePublication.id,
                procedure: pendingProcedure,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.publicationNotAwaitingConfirmation,
            );
            expect(stampStateGazetteIssueDeferralMock).not.toHaveBeenCalled();
            expect(confirmPublicationMock).not.toHaveBeenCalled();
        });

        it("returns the confirmation failure without logging", async () => {
            // Arrange
            const procedurePublication = submittedOpeningNotice();
            findByIdForUpdateMock.mockResolvedValue(procedurePublication);
            const notFound = failure({
                kind: failureKind.notFound,
                messageKeyword: "publication-form.not-found",
            });
            confirmPublicationMock.mockResolvedValue(notFound);

            // Act
            const result = await publishProcedureWithoutStateGazetteIssue({
                procedurePublicationId: procedurePublication.id,
                procedure: pendingProcedure,
            });

            // Assert
            expect(result).toBe(notFound);
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });
});
