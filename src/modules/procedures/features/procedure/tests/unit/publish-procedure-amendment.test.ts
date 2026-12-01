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
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import * as database from "@/building-blocks/infrastructure/database";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import * as procedurePublication from "../../../procedure-publication";
import { publishProcedureAmendment } from "../../application/publish-procedure-amendment/publish-procedure-amendment";
import * as validateAmendmentForPublishingModule from "../../application/publish-procedure-amendment/validate-amendment-for-publishing/validate-amendment-for-publishing";
import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureRepository } from "../../infrastructure/procedure-repository";

const writeLogMock = vi.fn();
let validateMock: MockInstance<
    typeof validateAmendmentForPublishingModule.validateAmendmentForPublishing
>;
let submitMock: MockInstance<
    typeof procedurePublication.submitProcedurePublication
>;
let findByIdMock: MockInstance<typeof procedureRepository.findById>;
let updateMock: MockInstance<typeof procedureRepository.update>;

const amendmentId = "019ee082-2000-7000-a92b-02af505a2bb6";
const originalId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const procedurePublicationId = "019ee082-3000-7000-a92b-03af505a2bb6";
const submissionId = "019ee082-4000-7000-a92b-04af505a2bb6";
const noticeAuthorEmail = "author@example.test";
const validationReport = { isValid: false, issues: [] };

const ensureInDraftStatusMock = vi.fn();
const beginPublicationMock = vi.fn();

function buildAmendment(
    overrides: {
        isAmendment?: boolean;
        amendmentOfProcedureId?: string | null;
    } = {},
) {
    return {
        id: amendmentId,
        isAmendment: overrides.isAmendment ?? true,
        amendmentOfProcedureId:
            overrides.amendmentOfProcedureId === undefined
                ? originalId
                : overrides.amendmentOfProcedureId,
        ensureInDraftStatus: ensureInDraftStatusMock,
        beginPublication: beginPublicationMock,
    } as never;
}

function buildOriginal(status: string = ProcedureStatus.Open) {
    return { id: originalId, status } as never;
}

beforeEach(() => {
    vi.spyOn(
        applicationLog,
        "prepareCurrentUserOperationLog",
    ).mockResolvedValue(writeLogMock);
    vi.spyOn(database, "executeInTransaction").mockImplementation(
        async (operation) => operation(),
    );
    validateMock = vi
        .spyOn(
            validateAmendmentForPublishingModule,
            "validateAmendmentForPublishing",
        )
        .mockResolvedValue({
            isValid: true,
            publicationForm: success({ procedurePublicationId }),
        } as never);
    submitMock = vi
        .spyOn(procedurePublication, "submitProcedurePublication")
        .mockResolvedValue(
            success({
                outcome: "submitted",
                submissionId,
                awaitsGazetteConfirmation: false,
            }) as never,
        );
    findByIdMock = vi
        .spyOn(procedureRepository, "findById")
        .mockResolvedValue(buildOriginal() as never);
    updateMock = vi
        .spyOn(procedureRepository, "update")
        .mockResolvedValue(undefined as never);
    ensureInDraftStatusMock.mockReturnValue(success());
    beginPublicationMock.mockReturnValue(success());
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("publishProcedureAmendment", () => {
    describe("success", () => {
        it("submits the amendment publication and reports the original it amends", async () => {
            // Arrange
            const amendment = buildAmendment();

            // Act
            const result = await publishProcedureAmendment({
                procedure: amendment,
                noticeAuthorEmail,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                outcome: "submitted",
                submissionId,
                originalProcedureId: originalId,
                awaitsGazetteConfirmation: false,
            });
            expect(submitMock).toHaveBeenCalledWith({
                procedurePublicationId,
                procedure: amendment,
                noticeAuthorEmail,
            });
            expect(updateMock).toHaveBeenCalledWith(amendment);
            expect(writeLogMock).toHaveBeenCalledWith({
                procedureId: originalId,
                amendmentId,
                submissionId,
            });
        });

        it("reports a validation failure of the submitted amendment without updating it", async () => {
            // Arrange
            submitMock.mockResolvedValue(
                success({
                    outcome: "validationFailed",
                    validationReport,
                }) as never,
            );

            // Act
            const result = await publishProcedureAmendment({
                procedure: buildAmendment(),
                noticeAuthorEmail,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                outcome: "validationFailed",
                validationReport,
            });
            expect(updateMock).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("refuses to publish a procedure that is not an amendment", async () => {
            // Arrange
            const notAnAmendment = buildAmendment({ isAmendment: false });

            // Act
            const result = await publishProcedureAmendment({
                procedure: notAnAmendment,
                noticeAuthorEmail,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(findByIdMock).not.toHaveBeenCalled();
        });

        it("refuses an amendment that names no original", async () => {
            // Arrange
            const orphanAmendment = buildAmendment({
                amendmentOfProcedureId: null,
            });

            // Act
            const result = await publishProcedureAmendment({
                procedure: orphanAmendment,
                noticeAuthorEmail,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });

        it("returns a not-found failure when the original procedure does not exist", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(null);

            // Act
            const result = await publishProcedureAmendment({
                procedure: buildAmendment(),
                noticeAuthorEmail,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("refuses an amendment whose original has been terminated", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(
                buildOriginal(ProcedureStatus.Terminated),
            );

            // Act
            const result = await publishProcedureAmendment({
                procedure: buildAmendment(),
                noticeAuthorEmail,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(submitMock).not.toHaveBeenCalled();
        });

        it("returns the draft-status failure of the amendment without submitting", async () => {
            // Arrange
            const notDraft = failure({
                kind: failureKind.state,
                messageKeyword: "notDraft",
            });
            ensureInDraftStatusMock.mockReturnValue(notDraft);

            // Act
            const result = await publishProcedureAmendment({
                procedure: buildAmendment(),
                noticeAuthorEmail,
            });

            // Assert
            expect(result).toBe(notDraft);
            expect(validateMock).not.toHaveBeenCalled();
        });

        it("returns the begin-publication failure without submitting", async () => {
            // Arrange
            const cannotBegin = failure({
                kind: failureKind.state,
                messageKeyword: "cannotBegin",
            });
            beginPublicationMock.mockReturnValue(cannotBegin);

            // Act
            const result = await publishProcedureAmendment({
                procedure: buildAmendment(),
                noticeAuthorEmail,
            });

            // Assert
            expect(result).toBe(cannotBegin);
            expect(submitMock).not.toHaveBeenCalled();
        });

        it("returns the submission failure without updating the amendment", async () => {
            // Arrange
            const notSubmittable = failure({
                kind: failureKind.state,
                messageKeyword: "submissionRejected",
            });
            submitMock.mockResolvedValue(notSubmittable as never);

            // Act
            const result = await publishProcedureAmendment({
                procedure: buildAmendment(),
                noticeAuthorEmail,
            });

            // Assert
            expect(result).toBe(notSubmittable);
            expect(updateMock).not.toHaveBeenCalled();
        });
    });
});
