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
import { publishProcedure } from "../../application/publish-procedure/publish-procedure";
import * as validateProcedureForPublishingModule from "../../application/validate-procedure-for-publishing/validate-procedure-for-publishing";
import { procedureRepository } from "../../infrastructure/procedure-repository";

const writeLogMock = vi.fn();
let validateMock: MockInstance<
    typeof validateProcedureForPublishingModule.validateProcedureForPublishing
>;
let submitMock: MockInstance<
    typeof procedurePublication.submitProcedurePublication
>;
let updateMock: MockInstance<typeof procedureRepository.update>;

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const procedurePublicationId = "019ee082-2000-7000-a92b-02af505a2bb6";
const submissionId = "019ee082-3000-7000-a92b-03af505a2bb6";
const noticeAuthorEmail = "author@example.test";
const validationReport = { isValid: false, issues: [] };

const ensureInDraftStatusMock = vi.fn();
const beginPublicationMock = vi.fn();

function buildProcedure(isAmendment = false) {
    return {
        id: procedureId,
        isAmendment,
        ensureInDraftStatus: ensureInDraftStatusMock,
        beginPublication: beginPublicationMock,
    } as never;
}

function readyValidation() {
    return {
        isValid: true,
        publicationForm: success({ procedurePublicationId }),
    } as never;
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
            validateProcedureForPublishingModule,
            "validateProcedureForPublishing",
        )
        .mockResolvedValue(readyValidation());
    submitMock = vi
        .spyOn(procedurePublication, "submitProcedurePublication")
        .mockResolvedValue(
            success({ outcome: "submitted", submissionId }) as never,
        );
    updateMock = vi
        .spyOn(procedureRepository, "update")
        .mockResolvedValue(undefined as never);
    ensureInDraftStatusMock.mockReturnValue(success());
    beginPublicationMock.mockReturnValue(success());
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("publishProcedure", () => {
    describe("success", () => {
        it("submits the publication, updates the procedure and logs the submission", async () => {
            // Arrange
            const procedure = buildProcedure();

            // Act
            const result = await publishProcedure({
                procedure,
                noticeAuthorEmail,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                outcome: "submitted",
                submissionId,
            });
            expect(submitMock).toHaveBeenCalledWith({
                procedurePublicationId,
                procedure,
                noticeAuthorEmail,
            });
            expect(updateMock).toHaveBeenCalledWith(procedure);
            expect(writeLogMock).toHaveBeenCalledWith({
                procedureId,
                submissionId,
            });
        });

        it("reports a validation failure of the submitted notice without updating the procedure", async () => {
            // Arrange
            const validationReportOutcome = {
                outcome: "validationFailed",
                validationReport,
            };
            submitMock.mockResolvedValue(
                success(validationReportOutcome) as never,
            );

            // Act
            const result = await publishProcedure({
                procedure: buildProcedure(),
                noticeAuthorEmail,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                outcome: "validationFailed",
                validationReport,
            });
            expect(updateMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("refuses to publish an amendment, which can only go live through its original", async () => {
            // Arrange
            const amendment = buildProcedure(true);

            // Act
            const result = await publishProcedure({
                procedure: amendment,
                noticeAuthorEmail,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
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
            const result = await publishProcedure({
                procedure: buildProcedure(),
                noticeAuthorEmail,
            });

            // Assert
            expect(result).toBe(cannotBegin);
            expect(submitMock).not.toHaveBeenCalled();
        });

        it("returns the submission failure without updating the procedure", async () => {
            // Arrange
            const notSubmittable = failure({
                kind: failureKind.state,
                messageKeyword: "submissionRejected",
            });
            submitMock.mockResolvedValue(notSubmittable as never);

            // Act
            const result = await publishProcedure({
                procedure: buildProcedure(),
                noticeAuthorEmail,
            });

            // Assert
            expect(result).toBe(notSubmittable);
            expect(updateMock).not.toHaveBeenCalled();
        });
    });
});
