import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
    "@/building-blocks/publication-forms-shared",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/publication-forms-shared")
        >()),
        publicationFormService: { submitDraft: vi.fn() },
    }),
);
vi.mock("../../infrastructure/concession-execution-info-repository", () => ({
    concessionExecutionInfoRepository: { save: vi.fn() },
}));
vi.mock("../../application/concession-execution-info-binding-resolver", () => ({
    createConcessionExecutionInfoBindingResolver: vi.fn(),
}));

import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { publicationFormService } from "@/building-blocks/publication-forms-shared";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared/domain";
import { createConcessionExecutionInfoBindingResolver } from "../../application/concession-execution-info-binding-resolver";
import { publishConcessionExecutionInfo } from "../../application/publish-concession-execution-info/publish-concession-execution-info";
import { ConcessionExecutionInfoStatus } from "../../domain/concession-execution-info-status";
import { concessionExecutionInfoRepository } from "../../infrastructure/concession-execution-info-repository";
import {
    buildConcession,
    buildExecutionInfo,
    fixturePublicationFormId,
} from "./concession-execution-info-fixtures";

const submitDraftMock = vi.mocked(publicationFormService.submitDraft);
const saveExecutionInfo = vi.mocked(concessionExecutionInfoRepository.save);
const createResolverMock = vi.mocked(
    createConcessionExecutionInfoBindingResolver,
);

const noticeAuthorEmail = "officer@example.bg";
const submissionId = "019ee082-1de6-7000-a92b-01af505a2bc9";
const validationReport = {
    passed: false,
    issues: [],
    checkedAt: "2026-10-14T10:00:00.000Z",
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe("publishConcessionExecutionInfo", () => {
    describe("success", () => {
        it("submits the report draft under the officer's email and reports it as submitted", async () => {
            // Arrange
            const executionInfo = buildExecutionInfo();
            const concession = buildConcession();
            const resolver = vi.fn();
            createResolverMock.mockReturnValue(resolver as never);
            submitDraftMock.mockResolvedValue(
                success({ outcome: "submitted", submissionId }),
            );

            // Act
            const result = await publishConcessionExecutionInfo({
                executionInfo,
                concession,
                noticeAuthorEmail,
            });

            // Assert
            expect(createResolverMock).toHaveBeenCalledWith(
                concession,
                executionInfo,
            );
            expect(submitDraftMock).toHaveBeenCalledWith(
                fixturePublicationFormId,
                noticeAuthorEmail,
                resolver,
                { onSubmitted: expect.any(Function) },
            );
            expect(result).toEqual({
                isSuccess: true,
                value: { outcome: "submitted" },
            });
        });

        it("marks the report as submitting and saves it when the hand-over commits", async () => {
            // Arrange
            const executionInfo = buildExecutionInfo();
            submitDraftMock.mockImplementation(
                async (_formId, _email, _resolver, options) => {
                    await options?.onSubmitted?.();

                    return success({ outcome: "submitted", submissionId });
                },
            );

            // Act
            await publishConcessionExecutionInfo({
                executionInfo,
                concession: buildConcession(),
                noticeAuthorEmail,
            });

            // Assert
            expect(executionInfo.status).toBe(PublicationFormStatus.Submitting);
            expect(saveExecutionInfo).toHaveBeenCalledWith(executionInfo);
        });

        it("returns the validation report without submitting when the provider rejects the answers", async () => {
            // Arrange
            submitDraftMock.mockResolvedValue(
                success({
                    outcome: "validationFailed",
                    report: validationReport,
                }),
            );

            // Act
            const result = await publishConcessionExecutionInfo({
                executionInfo: buildExecutionInfo(),
                concession: buildConcession(),
                noticeAuthorEmail,
            });

            // Assert
            expect(result).toEqual({
                isSuccess: true,
                value: {
                    outcome: "validationFailed",
                    validationReport,
                },
            });
            expect(saveExecutionInfo).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("refuses a report that is already published without submitting it", async () => {
            // Arrange
            const publishedInfo = buildExecutionInfo({
                status: ConcessionExecutionInfoStatus.Published,
                publishedAt: new Date("2026-10-01T08:00:00.000Z"),
            });

            // Act
            const result = await publishConcessionExecutionInfo({
                executionInfo: publishedInfo,
                concession: buildConcession(),
                noticeAuthorEmail,
            });

            // Assert
            expect(result).toMatchObject({
                error: { kind: failureKind.state },
            });
            expect(submitDraftMock).not.toHaveBeenCalled();
        });

        it("returns the submission failure", async () => {
            // Arrange
            const submissionFailure = failure({
                kind: failureKind.state,
                messageKeyword: "publicationForms.errors.submissionInFlight",
            });
            submitDraftMock.mockResolvedValue(submissionFailure as never);

            // Act
            const result = await publishConcessionExecutionInfo({
                executionInfo: buildExecutionInfo(),
                concession: buildConcession(),
                noticeAuthorEmail,
            });

            // Assert
            expect(result).toBe(submissionFailure);
            expect(saveExecutionInfo).not.toHaveBeenCalled();
        });
    });
});
