import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../infrastructure/concession-repository", () => ({
    concessionRepository: {
        findById: vi.fn(),
        update: vi.fn(),
    },
}));

vi.mock("@/building-blocks/application-log", () => ({
    applicationLogModuleType: { concession: "concession" },
    applicationLogOperationType: {
        submitConcessionAmendmentForPublication:
            "submit-concession-amendment-for-publication",
    },
    prepareCurrentUserOperationLog: vi.fn(async () => writeLogMock),
}));

const { writeLogMock } = vi.hoisted(() => ({
    writeLogMock: vi.fn(),
}));

vi.mock("../../../concession-publication", () => ({
    submitConcessionPublicationSet: vi.fn(),
}));

vi.mock(
    "../../application/publish-concession-amendment/validate-concession-amendment-for-publishing/validate-concession-amendment-for-publishing",
    () => ({ validateConcessionAmendmentForPublishing: vi.fn() }),
);

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { submitConcessionPublicationSet } from "../../../concession-publication";
import { publishConcessionAmendment } from "../../application/publish-concession-amendment/publish-concession-amendment";
import { validateConcessionAmendmentForPublishing } from "../../application/publish-concession-amendment/validate-concession-amendment-for-publishing/validate-concession-amendment-for-publishing";
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionRepository } from "../../infrastructure/concession-repository";

const findByIdMock = vi.mocked(concessionRepository.findById);
const validateAmendmentMock = vi.mocked(
    validateConcessionAmendmentForPublishing,
);
const submitConcessionPublicationSetMock = vi.mocked(
    submitConcessionPublicationSet,
);

const amendmentId = "019ee082-1de6-7000-a92b-01af505a2bb7";
const originalConcessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const concessionPublicationId = "019ee082-1de6-7000-a92b-01af505a2bb8";
const noticeAuthorEmail = "author@example.test";

function buildAmendment(
    overrides: {
        amendmentOfConcessionId?: string | null;
        ensureInDraftStatus?: () => unknown;
        beginPublication?: () => unknown;
    } = {},
) {
    return {
        id: amendmentId,
        isAmendment: true,
        amendmentOfConcessionId:
            overrides.amendmentOfConcessionId === undefined
                ? originalConcessionId
                : overrides.amendmentOfConcessionId,
        ensureInDraftStatus: vi.fn(
            overrides.ensureInDraftStatus ?? (() => success()),
        ),
        beginPublication: vi.fn(
            overrides.beginPublication ?? (() => success()),
        ),
    };
}

function buildOriginal() {
    return { id: originalConcessionId, status: ConcessionStatus.Open };
}

function validPublishingChecklist() {
    return {
        isValid: true,
        publicationForm: success({
            forms: [{ concessionPublicationId }],
        }),
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    findByIdMock.mockResolvedValue(buildOriginal() as never);
    validateAmendmentMock.mockResolvedValue(
        validPublishingChecklist() as never,
    );
});

describe("publishConcessionAmendment", () => {
    describe("success", () => {
        it("records every companion submission when the notice set holds more than one notice", async () => {
            // Arrange
            const amendment = buildAmendment();
            const firstSubmissionId = "019ee082-1de6-7000-a92b-01af505a2bb9";
            const companionSubmissionId =
                "019ee082-1de6-7000-a92b-01af505a2bba";
            submitConcessionPublicationSetMock.mockImplementation(
                async ({ onSubmitted }) => {
                    await onSubmitted([
                        firstSubmissionId,
                        companionSubmissionId,
                    ]);
                    return success({
                        outcome: "submitted",
                        submissionIds: [
                            firstSubmissionId,
                            companionSubmissionId,
                        ],
                        awaitsGazetteConfirmation: false,
                    }) as never;
                },
            );

            // Act
            const result = await publishConcessionAmendment({
                concession: amendment as never,
                noticeAuthorEmail,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                outcome: "submitted",
                submissionId: firstSubmissionId,
                originalConcessionId,
                awaitsGazetteConfirmation: false,
            });
            expect(concessionRepository.update).toHaveBeenCalledWith(amendment);
            expect(writeLogMock).toHaveBeenCalledWith({
                concessionId: originalConcessionId,
                amendmentId,
                submissionId: firstSubmissionId,
                companionSubmissionIds: [companionSubmissionId],
            });
        });

        it("reports a publisher refusal as a validation-failed outcome without persisting the amendment", async () => {
            // Arrange
            const amendment = buildAmendment();
            const validationReport = {
                passed: false,
                issues: [],
                checkedAt: "2026-07-11T09:00:00.000Z",
            };
            submitConcessionPublicationSetMock.mockResolvedValue(
                success({
                    outcome: "validationFailed",
                    validationReport,
                }) as never,
            );

            // Act
            const result = await publishConcessionAmendment({
                concession: amendment as never,
                noticeAuthorEmail,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                outcome: "validationFailed",
                validationReport,
            });
            expect(concessionRepository.update).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("refuses an amendment that does not name the concession it amends", async () => {
            // Arrange
            const amendment = buildAmendment({ amendmentOfConcessionId: null });

            // Act
            const result = await publishConcessionAmendment({
                concession: amendment as never,
                noticeAuthorEmail,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notAnAmendment,
            );
            expect(validateAmendmentMock).not.toHaveBeenCalled();
        });

        it("refuses an amendment whose original concession no longer exists", async () => {
            // Arrange
            const amendment = buildAmendment();
            findByIdMock.mockResolvedValue(null);

            // Act
            const result = await publishConcessionAmendment({
                concession: amendment as never,
                noticeAuthorEmail,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notFound,
            );
            expect(validateAmendmentMock).not.toHaveBeenCalled();
        });

        it("returns the entity's refusal to be in draft without validating the amendment", async () => {
            // Arrange
            const refusal = failure({
                kind: failureKind.state,
                messageKeyword: str.concessions.errors.notAnAmendment,
            });
            const amendment = buildAmendment({
                ensureInDraftStatus: () => refusal,
            });

            // Act
            const result = await publishConcessionAmendment({
                concession: amendment as never,
                noticeAuthorEmail,
            });

            // Assert
            expect(result).toBe(refusal);
            expect(validateAmendmentMock).not.toHaveBeenCalled();
        });

        it("returns the entity's refusal to begin publication without handing the forms over", async () => {
            // Arrange
            const refusal = failure({
                kind: failureKind.state,
                messageKeyword: str.concessions.errors.notAnAmendment,
            });
            const amendment = buildAmendment({
                beginPublication: () => refusal,
            });

            // Act
            const result = await publishConcessionAmendment({
                concession: amendment as never,
                noticeAuthorEmail,
            });

            // Assert
            expect(result).toBe(refusal);
            expect(submitConcessionPublicationSetMock).not.toHaveBeenCalled();
        });

        it("returns the hand-over failure when the publication set cannot be submitted", async () => {
            // Arrange
            const handOverFailure = failure({
                kind: failureKind.state,
                messageKeyword: str.concessions.errors.notAnAmendment,
            });
            const amendment = buildAmendment();
            submitConcessionPublicationSetMock.mockResolvedValue(
                handOverFailure as never,
            );

            // Act
            const result = await publishConcessionAmendment({
                concession: amendment as never,
                noticeAuthorEmail,
            });

            // Assert
            expect(result).toBe(handOverFailure);
            expect(amendment.beginPublication).toHaveBeenCalledTimes(1);
        });
    });
});
