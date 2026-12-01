import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
    "@/building-blocks/publication-forms-shared",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/publication-forms-shared")
        >()),
        publicationFormService: { resolveStatusToMirror: vi.fn() },
    }),
);
vi.mock("../../infrastructure/concession-execution-info-repository", () => ({
    concessionExecutionInfoRepository: {
        findByPublicationFormIdForUpdate: vi.fn(),
        save: vi.fn(),
    },
}));

import {
    PublicationFormStatus,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { PublicationFormStatusChangedSyncConcessionExecutionInfo } from "../../application/domain-event-handlers/publication-form-status-changed-sync-concession-execution-info";
import { concessionExecutionInfoRepository } from "../../infrastructure/concession-execution-info-repository";
import {
    buildExecutionInfo,
    fixturePublicationFormId,
} from "./concession-execution-info-fixtures";

const findByPublicationFormIdForUpdate = vi.mocked(
    concessionExecutionInfoRepository.findByPublicationFormIdForUpdate,
);
const saveExecutionInfo = vi.mocked(concessionExecutionInfoRepository.save);
const resolveStatusToMirror = vi.mocked(
    publicationFormService.resolveStatusToMirror,
);

const publishedAt = new Date("2026-10-14T09:30:00.000Z");
const statusChangedEvent = {
    type: "publication-forms.status-changed.v1",
    payload: {
        publicationFormId: fixturePublicationFormId,
        status: PublicationFormStatus.Published,
        previousStatus: PublicationFormStatus.Submitted,
        publishedAt: publishedAt.toISOString(),
    },
} as never;

beforeEach(() => {
    vi.clearAllMocks();
});

describe("PublicationFormStatusChangedSyncConcessionExecutionInfo", () => {
    describe("success", () => {
        it("mirrors the resolved form status and publication date onto the report and saves it", async () => {
            // Arrange
            const executionInfo = buildExecutionInfo();
            findByPublicationFormIdForUpdate.mockResolvedValue(executionInfo);
            resolveStatusToMirror.mockResolvedValue({
                status: PublicationFormStatus.Published,
                publishedAt,
            } as never);

            // Act
            await PublicationFormStatusChangedSyncConcessionExecutionInfo.handle(
                statusChangedEvent,
            );

            // Assert
            expect(findByPublicationFormIdForUpdate).toHaveBeenCalledWith(
                fixturePublicationFormId,
            );
            expect(resolveStatusToMirror).toHaveBeenCalledWith(
                statusChangedEvent,
            );
            expect(executionInfo.status).toBe(PublicationFormStatus.Published);
            expect(executionInfo.publishedAt).toEqual(publishedAt);
            expect(saveExecutionInfo).toHaveBeenCalledWith(executionInfo);
        });

        it("leaves a form that no report owns untouched", async () => {
            // Arrange
            findByPublicationFormIdForUpdate.mockResolvedValue(null);

            // Act
            await PublicationFormStatusChangedSyncConcessionExecutionInfo.handle(
                statusChangedEvent,
            );

            // Assert
            expect(resolveStatusToMirror).not.toHaveBeenCalled();
            expect(saveExecutionInfo).not.toHaveBeenCalled();
        });

        it("skips the write when the form has no status to mirror", async () => {
            // Arrange
            const executionInfo = buildExecutionInfo();
            findByPublicationFormIdForUpdate.mockResolvedValue(executionInfo);
            resolveStatusToMirror.mockResolvedValue(null);

            // Act
            await PublicationFormStatusChangedSyncConcessionExecutionInfo.handle(
                statusChangedEvent,
            );

            // Assert
            expect(executionInfo.status).toBe(PublicationFormStatus.Draft);
            expect(saveExecutionInfo).not.toHaveBeenCalled();
        });
    });
});
