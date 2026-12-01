import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        executeInTransactionForResult: (work: () => Promise<unknown>) => work(),
    }),
);
vi.mock(
    "@/building-blocks/publication-forms-shared",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/publication-forms-shared")
        >()),
        publicationFormService: {
            deleteForm: vi.fn(),
            getFormOutline: vi.fn(),
            lockForm: vi.fn(),
        },
    }),
);
vi.mock("../../infrastructure/concession-execution-info-repository", () => ({
    concessionExecutionInfoRepository: {
        deleteById: vi.fn(),
        findByIdForUpdate: vi.fn(),
    },
}));

import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { publicationFormService } from "@/building-blocks/publication-forms-shared";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared/domain";
import { deleteConcessionExecutionInfo } from "../../application/delete-concession-execution-info/delete-concession-execution-info";
import { concessionExecutionInfoRepository } from "../../infrastructure/concession-execution-info-repository";
import {
    buildExecutionInfo,
    fixtureExecutionInfoId,
    fixturePublicationFormId,
} from "./concession-execution-info-fixtures";

const getFormOutlineMock = vi.mocked(publicationFormService.getFormOutline);
const lockFormMock = vi.mocked(publicationFormService.lockForm);
const deleteFormMock = vi.mocked(publicationFormService.deleteForm);
const findByIdForUpdateMock = vi.mocked(
    concessionExecutionInfoRepository.findByIdForUpdate,
);
const deleteByIdMock = vi.mocked(concessionExecutionInfoRepository.deleteById);

function outlineWithStatus(status: PublicationFormStatus) {
    return success({ status } as never);
}

beforeEach(() => {
    vi.clearAllMocks();
    getFormOutlineMock.mockResolvedValue(
        outlineWithStatus(PublicationFormStatus.Draft) as never,
    );
    findByIdForUpdateMock.mockResolvedValue(buildExecutionInfo() as never);
});

describe("deleteConcessionExecutionInfo", () => {
    describe("success", () => {
        it("deletes an unpublished report and its form once the form is locked", async () => {
            // Arrange
            const executionInfo = buildExecutionInfo();

            // Act
            const result = await deleteConcessionExecutionInfo(executionInfo);

            // Assert
            expect(getFormOutlineMock).toHaveBeenCalledWith(
                fixturePublicationFormId,
            );
            expect(lockFormMock).toHaveBeenCalledWith(fixturePublicationFormId);
            expect(findByIdForUpdateMock).toHaveBeenCalledWith(
                fixtureExecutionInfoId,
            );
            expect(deleteByIdMock).toHaveBeenCalledWith(fixtureExecutionInfoId);
            expect(deleteFormMock).toHaveBeenCalledWith(
                fixturePublicationFormId,
            );
            expect(result.isSuccess).toBe(true);
        });
    });

    describe("failure", () => {
        it("returns the outline failure without locking when the form cannot be read", async () => {
            // Arrange
            const outlineFailure = failure({
                kind: failureKind.notFound,
                messageKeyword: "publicationForms.errors.notFound",
            });
            getFormOutlineMock.mockResolvedValue(outlineFailure as never);

            // Act
            const result = await deleteConcessionExecutionInfo(
                buildExecutionInfo(),
            );

            // Assert
            expect(result).toBe(outlineFailure);
            expect(lockFormMock).not.toHaveBeenCalled();
            expect(deleteByIdMock).not.toHaveBeenCalled();
        });

        it("refuses a report whose form is no longer editable before taking the lock", async () => {
            // Arrange
            getFormOutlineMock.mockResolvedValue(
                outlineWithStatus(PublicationFormStatus.Submitted) as never,
            );

            // Act
            const result = await deleteConcessionExecutionInfo(
                buildExecutionInfo(),
            );

            // Assert
            expect(result).toMatchObject({
                error: { kind: failureKind.state },
            });
            expect(lockFormMock).not.toHaveBeenCalled();
            expect(deleteFormMock).not.toHaveBeenCalled();
        });

        it("returns not found when the report disappears before the lock is taken", async () => {
            // Arrange
            findByIdForUpdateMock.mockResolvedValue(null);

            // Act
            const result = await deleteConcessionExecutionInfo(
                buildExecutionInfo(),
            );

            // Assert
            expect(result).toMatchObject({
                error: { kind: failureKind.notFound },
            });
            expect(deleteByIdMock).not.toHaveBeenCalled();
            expect(deleteFormMock).not.toHaveBeenCalled();
        });

        it("returns the locked outline failure without deleting anything", async () => {
            // Arrange
            const outlineFailure = failure({
                kind: failureKind.notFound,
                messageKeyword: "publicationForms.errors.notFound",
            });
            getFormOutlineMock
                .mockResolvedValueOnce(
                    outlineWithStatus(PublicationFormStatus.Draft) as never,
                )
                .mockResolvedValueOnce(outlineFailure as never);

            // Act
            const result = await deleteConcessionExecutionInfo(
                buildExecutionInfo(),
            );

            // Assert
            expect(result).toBe(outlineFailure);
            expect(deleteByIdMock).not.toHaveBeenCalled();
        });

        it("refuses a report whose form left draft while the lock was awaited", async () => {
            // Arrange
            getFormOutlineMock
                .mockResolvedValueOnce(
                    outlineWithStatus(PublicationFormStatus.Draft) as never,
                )
                .mockResolvedValueOnce(
                    outlineWithStatus(PublicationFormStatus.Submitted) as never,
                );

            // Act
            const result = await deleteConcessionExecutionInfo(
                buildExecutionInfo(),
            );

            // Assert
            expect(result).toMatchObject({
                error: { kind: failureKind.state },
            });
            expect(deleteByIdMock).not.toHaveBeenCalled();
            expect(deleteFormMock).not.toHaveBeenCalled();
        });
    });
});
