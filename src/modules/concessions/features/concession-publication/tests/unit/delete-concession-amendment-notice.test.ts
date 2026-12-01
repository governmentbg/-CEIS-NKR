import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { ConcessionStatus } from "../../../concession/domain/concession-status";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";
import {
    buildConcession,
    buildConcessionPublication,
} from "./concession-publication-fixtures";

const {
    writeLogMock,
    prepareCurrentUserOperationLogMock,
    findAllByConcessionIdMock,
    findByIdForUpdateMock,
    getFormOutlineMock,
    deleteConcessionPublicationsMock,
} = vi.hoisted(() => ({
    writeLogMock: vi.fn(),
    prepareCurrentUserOperationLogMock: vi.fn(),
    findAllByConcessionIdMock: vi.fn(),
    findByIdForUpdateMock: vi.fn(),
    getFormOutlineMock: vi.fn(),
    deleteConcessionPublicationsMock: vi.fn(),
}));

vi.mock("@/building-blocks/application-log", async (original) => ({
    ...(await original<typeof import("@/building-blocks/application-log")>()),
    prepareCurrentUserOperationLog: prepareCurrentUserOperationLogMock,
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransactionForResult: (operation: () => unknown) => operation(),
    registerAuditActorSessionResolver: vi.fn(),
}));

vi.mock("@/building-blocks/publication-forms-shared", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/publication-forms-shared")
    >()),
    publicationFormService: { getFormOutline: getFormOutlineMock },
}));

vi.mock(
    "../../infrastructure/concession-publication-read-only-repository",
    () => ({
        concessionPublicationReadOnlyRepository: {
            findAllByConcessionId: findAllByConcessionIdMock,
        },
    }),
);

vi.mock("../../infrastructure/concession-publication-repository", () => ({
    concessionPublicationRepository: {
        findByIdForUpdate: findByIdForUpdateMock,
    },
}));

vi.mock(
    "../../application/delete-concession-publications/delete-concession-publications",
    () => ({
        deleteConcessionPublications: deleteConcessionPublicationsMock,
    }),
);

const { deleteConcessionAmendmentNotice } = await import(
    "../../application/delete-concession-amendment-notice/delete-concession-amendment-notice"
);

const originalConcessionId = createUuid();
const amendmentId = createUuid();

function draftAmendment() {
    return buildConcession({
        id: amendmentId,
        status: ConcessionStatus.Draft,
        amendmentOfConcessionId: originalConcessionId,
    });
}

function amendmentNotice() {
    return buildConcessionPublication({
        concessionId: amendmentId,
        kind: ConcessionPublicationKind.AmendmentNotice,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    prepareCurrentUserOperationLogMock.mockResolvedValue(writeLogMock);
    getFormOutlineMock.mockResolvedValue(
        success({ status: PublicationFormStatus.Draft }),
    );
});

describe("deleteConcessionAmendmentNotice", () => {
    describe("success", () => {
        it("deletes the amendment's publications once its draft notice is locked, and logs against the original concession", async () => {
            // Arrange
            const amendment = draftAmendment();
            const notice = amendmentNotice();
            findAllByConcessionIdMock.mockResolvedValue([notice]);
            findByIdForUpdateMock.mockResolvedValue(notice);
            deleteConcessionPublicationsMock.mockResolvedValue(undefined);

            // Act
            const result = await deleteConcessionAmendmentNotice(amendment);

            // Assert
            expectSuccessResult(result);
            expect(findAllByConcessionIdMock).toHaveBeenCalledWith(amendmentId);
            expect(getFormOutlineMock).toHaveBeenCalledWith(
                notice.publicationFormId,
            );
            expect(deleteConcessionPublicationsMock).toHaveBeenCalledWith(
                amendmentId,
            );
            expect(writeLogMock).toHaveBeenCalledWith({
                concessionId: originalConcessionId,
                amendmentId,
                concessionPublicationId: notice.id,
            });
        });
    });

    describe("failure", () => {
        it("rejects a concession that is not an amendment", async () => {
            // Arrange
            const original = buildConcession({
                status: ConcessionStatus.Draft,
                amendmentOfConcessionId: null,
            });

            // Act
            const result = await deleteConcessionAmendmentNotice(original);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(findAllByConcessionIdMock).not.toHaveBeenCalled();
        });

        it("rejects an amendment that has already left draft", async () => {
            // Arrange
            const amendment = buildConcession({
                id: amendmentId,
                status: ConcessionStatus.Open,
                amendmentOfConcessionId: originalConcessionId,
            });

            // Act
            const result = await deleteConcessionAmendmentNotice(amendment);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(findAllByConcessionIdMock).not.toHaveBeenCalled();
        });

        it("reports not found when the amendment has no amendment notice", async () => {
            // Arrange
            findAllByConcessionIdMock.mockResolvedValue([
                buildConcessionPublication({
                    concessionId: amendmentId,
                    kind: ConcessionPublicationKind.AwardNotice,
                }),
            ]);

            // Act
            const result = await deleteConcessionAmendmentNotice(
                draftAmendment(),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.publicationForms.errors.notFound,
            );
            expect(getFormOutlineMock).not.toHaveBeenCalled();
            expect(deleteConcessionPublicationsMock).not.toHaveBeenCalled();
        });

        it("returns the outline failure of a notice's form without deleting", async () => {
            // Arrange
            findAllByConcessionIdMock.mockResolvedValue([amendmentNotice()]);
            const outlineFailure = failure({
                kind: failureKind.notFound,
                messageKeyword: "publicationForm.missing",
            });
            getFormOutlineMock.mockResolvedValue(outlineFailure);

            // Act
            const result = await deleteConcessionAmendmentNotice(
                draftAmendment(),
            );

            // Assert
            expect(result).toBe(outlineFailure);
            expect(deleteConcessionPublicationsMock).not.toHaveBeenCalled();
        });

        it("rejects a notice whose form has already left draft", async () => {
            // Arrange
            findAllByConcessionIdMock.mockResolvedValue([amendmentNotice()]);
            getFormOutlineMock.mockResolvedValue(
                success({ status: PublicationFormStatus.Submitted }),
            );

            // Act
            const result = await deleteConcessionAmendmentNotice(
                draftAmendment(),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.amendmentNoticeNotDeletable,
            );
            expect(deleteConcessionPublicationsMock).not.toHaveBeenCalled();
        });

        it("reports not found when the notice disappears before its lock is taken", async () => {
            // Arrange
            const notice = amendmentNotice();
            findAllByConcessionIdMock.mockResolvedValue([notice]);
            findByIdForUpdateMock.mockResolvedValue(null);

            // Act
            const result = await deleteConcessionAmendmentNotice(
                draftAmendment(),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(findByIdForUpdateMock).toHaveBeenCalledWith(notice.id);
            expect(deleteConcessionPublicationsMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });

        it("rejects a notice that left draft while waiting for its lock", async () => {
            // Arrange
            const notice = amendmentNotice();
            findAllByConcessionIdMock.mockResolvedValue([notice]);
            findByIdForUpdateMock.mockResolvedValue(notice);
            getFormOutlineMock
                .mockResolvedValueOnce(
                    success({ status: PublicationFormStatus.Draft }),
                )
                .mockResolvedValueOnce(
                    success({ status: PublicationFormStatus.Submitted }),
                );

            // Act
            const result = await deleteConcessionAmendmentNotice(
                draftAmendment(),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(deleteConcessionPublicationsMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });
});
