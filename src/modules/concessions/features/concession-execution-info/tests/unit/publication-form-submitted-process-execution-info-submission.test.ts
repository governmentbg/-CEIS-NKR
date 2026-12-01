import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
    "@/building-blocks/publication-forms-shared",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/publication-forms-shared")
        >()),
        publicationFormService: { processSubmission: vi.fn() },
    }),
);
vi.mock("@/building-blocks/infrastructure/logging", () => ({
    logger: { error: vi.fn() },
}));
vi.mock("../../infrastructure/concession-execution-info-repository", () => ({
    concessionExecutionInfoRepository: {
        findByPublicationFormId: vi.fn(),
        save: vi.fn(),
    },
}));

import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { logger } from "@/building-blocks/infrastructure/logging";
import {
    PublicationFormStatus,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { PublicationFormSubmittedProcessExecutionInfoSubmission } from "../../application/domain-event-handlers/publication-form-submitted-process-execution-info-submission";
import { concessionExecutionInfoRepository } from "../../infrastructure/concession-execution-info-repository";
import {
    buildExecutionInfo,
    fixturePublicationFormId,
} from "./concession-execution-info-fixtures";

const findByPublicationFormId = vi.mocked(
    concessionExecutionInfoRepository.findByPublicationFormId,
);
const saveExecutionInfo = vi.mocked(concessionExecutionInfoRepository.save);
const processSubmission = vi.mocked(publicationFormService.processSubmission);
const loggerErrorMock = vi.mocked(logger.error);

const submissionId = "019ee082-1de6-7000-a92b-01af505a2bc9";
const submittedEvent = {
    type: "publication-forms.submitted.v1",
    payload: { publicationFormId: fixturePublicationFormId, submissionId },
} as never;

beforeEach(() => {
    vi.clearAllMocks();
});

describe("PublicationFormSubmittedProcessExecutionInfoSubmission", () => {
    describe("success", () => {
        it("processes the submission of a report and mirrors the form status it reaches", async () => {
            // Arrange
            const executionInfo = buildExecutionInfo();
            findByPublicationFormId.mockResolvedValue(executionInfo);
            processSubmission.mockResolvedValue(
                success({
                    outcome: "submitted",
                    formStatus: PublicationFormStatus.Published,
                }) as never,
            );

            // Act
            await PublicationFormSubmittedProcessExecutionInfoSubmission.handle(
                submittedEvent,
            );

            // Assert
            expect(processSubmission).toHaveBeenCalledWith(submissionId);
            expect(executionInfo.status).toBe(PublicationFormStatus.Published);
            expect(saveExecutionInfo).toHaveBeenCalledWith(executionInfo);
            expect(loggerErrorMock).not.toHaveBeenCalled();
        });

        it("ignores a submitted form that no report owns", async () => {
            // Arrange
            findByPublicationFormId.mockResolvedValue(null);

            // Act
            await PublicationFormSubmittedProcessExecutionInfoSubmission.handle(
                submittedEvent,
            );

            // Assert
            expect(processSubmission).not.toHaveBeenCalled();
            expect(saveExecutionInfo).not.toHaveBeenCalled();
        });

        it("leaves a report untouched when its submission was already skipped", async () => {
            // Arrange
            findByPublicationFormId.mockResolvedValue(buildExecutionInfo());
            processSubmission.mockResolvedValue(
                success({
                    outcome: "skipped",
                    formStatus: PublicationFormStatus.Submitted,
                }) as never,
            );

            // Act
            await PublicationFormSubmittedProcessExecutionInfoSubmission.handle(
                submittedEvent,
            );

            // Assert
            expect(saveExecutionInfo).not.toHaveBeenCalled();
        });

        it("logs the submission failure and leaves the report unchanged", async () => {
            // Arrange
            findByPublicationFormId.mockResolvedValue(buildExecutionInfo());
            processSubmission.mockResolvedValue(
                failure({
                    kind: failureKind.notFound,
                    messageKeyword: "concessions.executionInfo.errors.notFound",
                }),
            );

            // Act
            await PublicationFormSubmittedProcessExecutionInfoSubmission.handle(
                submittedEvent,
            );

            // Assert
            expect(loggerErrorMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    message: "concessions.executionInfo.errors.notFound",
                }),
                "Processing a scheduled execution information submission failed.",
                {
                    submissionId,
                    publicationFormId: fixturePublicationFormId,
                },
            );
            expect(saveExecutionInfo).not.toHaveBeenCalled();
        });
    });
});
