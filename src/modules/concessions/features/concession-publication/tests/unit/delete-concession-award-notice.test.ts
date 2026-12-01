import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { applicationLogOperationType } from "@/building-blocks/application-log";
import { specialConcessionLaws } from "@/building-blocks/domain/concession-law";
import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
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
    deleteByIdMock,
    getFormOutlineMock,
    deleteFormMock,
} = vi.hoisted(() => ({
    writeLogMock: vi.fn(),
    prepareCurrentUserOperationLogMock: vi.fn(),
    findAllByConcessionIdMock: vi.fn(),
    findByIdForUpdateMock: vi.fn(),
    deleteByIdMock: vi.fn(),
    getFormOutlineMock: vi.fn(),
    deleteFormMock: vi.fn(),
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
    publicationFormService: {
        getFormOutline: getFormOutlineMock,
        deleteForm: deleteFormMock,
    },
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
        deleteById: deleteByIdMock,
    },
}));

const { deleteConcessionAwardNotice } = await import(
    "../../application/delete-concession-award-notice/delete-concession-award-notice"
);

const concessionId = createUuid();

function procedureBornConcession() {
    return buildConcession({
        id: concessionId,
        procedureId: createUuid(),
        isAboveEuropeanThreshold: true,
    });
}

function annex4Concession() {
    return buildConcession({
        id: concessionId,
        origin: ConcessionOrigin.Annex4Exception,
        isAboveEuropeanThreshold: true,
    });
}

function awardNotice(
    formKey: ConcessionPublicationFormKey = ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
) {
    return buildConcessionPublication({
        concessionId,
        formKey,
        kind: ConcessionPublicationKind.AwardNotice,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    prepareCurrentUserOperationLogMock.mockResolvedValue(writeLogMock);
    getFormOutlineMock.mockResolvedValue(
        success({ status: PublicationFormStatus.Draft }),
    );
    deleteFormMock.mockResolvedValue(undefined);
    deleteByIdMock.mockResolvedValue(undefined);
});

describe("deleteConcessionAwardNotice", () => {
    describe("success", () => {
        it("deletes the drafted award notice's form and row once it is locked, and logs the keys it gave up", async () => {
            // Arrange
            const concession = procedureBornConcession();
            const notice = awardNotice();
            findAllByConcessionIdMock.mockResolvedValue([notice]);
            findByIdForUpdateMock.mockResolvedValue(notice);

            // Act
            const result = await deleteConcessionAwardNotice(concession);

            // Assert
            expectSuccessResult(result);
            expect(findAllByConcessionIdMock).toHaveBeenCalledWith(
                concessionId,
            );
            expect(findByIdForUpdateMock).toHaveBeenCalledWith(notice.id);
            expect(getFormOutlineMock).toHaveBeenCalledWith(
                notice.publicationFormId,
            );
            expect(deleteFormMock).toHaveBeenCalledWith(
                notice.publicationFormId,
            );
            expect(deleteByIdMock).toHaveBeenCalledWith(notice.id);
            expect(prepareCurrentUserOperationLogMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    operationType:
                        applicationLogOperationType.deleteConcessionAwardNotice,
                }),
            );
            expect(writeLogMock).toHaveBeenCalledWith({
                concessionId,
                concessionPublicationIds: [notice.id],
                formKeys: [notice.formKey],
            });
        });

        it("deletes every row of an Annex 4 award set, the Формуляр and the TED notice together", async () => {
            // Arrange
            const concession = annex4Concession();
            const lotForm = awardNotice(
                ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
            );
            const tedNotice = awardNotice(
                ConcessionPublicationFormKey.TedAwardNotice,
            );
            findAllByConcessionIdMock.mockResolvedValue([lotForm, tedNotice]);
            findByIdForUpdateMock.mockImplementation(async (id: string) =>
                id === lotForm.id ? lotForm : tedNotice,
            );

            // Act
            const result = await deleteConcessionAwardNotice(concession);

            // Assert
            expectSuccessResult(result);
            expect(deleteFormMock).toHaveBeenCalledTimes(2);
            expect(deleteFormMock).toHaveBeenCalledWith(
                lotForm.publicationFormId,
            );
            expect(deleteFormMock).toHaveBeenCalledWith(
                tedNotice.publicationFormId,
            );
            expect(deleteByIdMock).toHaveBeenCalledTimes(2);
            expect(deleteByIdMock).toHaveBeenCalledWith(lotForm.id);
            expect(deleteByIdMock).toHaveBeenCalledWith(tedNotice.id);
            expect(writeLogMock).toHaveBeenCalledWith({
                concessionId,
                concessionPublicationIds: [lotForm.id, tedNotice.id],
                formKeys: [lotForm.formKey, tedNotice.formKey],
            });
        });

        it("deletes a notice whose form is ready to submit, which no publisher holds yet", async () => {
            // Arrange
            const notice = awardNotice();
            findAllByConcessionIdMock.mockResolvedValue([notice]);
            findByIdForUpdateMock.mockResolvedValue(notice);
            getFormOutlineMock.mockResolvedValue(
                success({ status: PublicationFormStatus.ReadyToSubmit }),
            );

            // Act
            const result = await deleteConcessionAwardNotice(
                procedureBornConcession(),
            );

            // Assert
            expectSuccessResult(result);
            expect(deleteFormMock).toHaveBeenCalledWith(
                notice.publicationFormId,
            );
            expect(deleteByIdMock).toHaveBeenCalledWith(notice.id);
        });

        it("leaves the amendment notices of the concession in place", async () => {
            // Arrange
            const notice = awardNotice();
            const amendmentNotice = buildConcessionPublication({
                concessionId,
                kind: ConcessionPublicationKind.AmendmentNotice,
            });
            findAllByConcessionIdMock.mockResolvedValue([
                notice,
                amendmentNotice,
            ]);
            findByIdForUpdateMock.mockResolvedValue(notice);

            // Act
            const result = await deleteConcessionAwardNotice(
                procedureBornConcession(),
            );

            // Assert
            expectSuccessResult(result);
            expect(deleteByIdMock).toHaveBeenCalledTimes(1);
            expect(deleteByIdMock).toHaveBeenCalledWith(notice.id);
            expect(deleteByIdMock).not.toHaveBeenCalledWith(amendmentNotice.id);
        });
    });

    describe("failure", () => {
        it("rejects an amendment, which owns no award notice", async () => {
            // Arrange
            const amendment = buildConcession({
                amendmentOfConcessionId: createUuid(),
            });

            // Act
            const result = await deleteConcessionAwardNotice(amendment);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.awardNoticeNotDeletable,
            );
            expect(findAllByConcessionIdMock).not.toHaveBeenCalled();
        });

        it.each(specialConcessionLaws)(
            "rejects a %s concession, whose single Формуляр is not deleted from here, without reading its publications",
            async (law) => {
                // Arrange
                const concession = buildConcession({
                    id: concessionId,
                    law,
                    origin: ConcessionOrigin.SpecialLaw,
                });

                // Act
                const result = await deleteConcessionAwardNotice(concession);

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
                expect(result.error.messageKeyword).toBe(
                    str.concessions.errors.awardNoticeNotDeletable,
                );
                expect(findAllByConcessionIdMock).not.toHaveBeenCalled();
                expect(getFormOutlineMock).not.toHaveBeenCalled();
                expect(deleteFormMock).not.toHaveBeenCalled();
                expect(deleteByIdMock).not.toHaveBeenCalled();
            },
        );

        it("reports not found when the concession has no award notice", async () => {
            // Arrange
            findAllByConcessionIdMock.mockResolvedValue([
                buildConcessionPublication({
                    concessionId,
                    kind: ConcessionPublicationKind.AmendmentNotice,
                }),
            ]);

            // Act
            const result = await deleteConcessionAwardNotice(
                procedureBornConcession(),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.publicationForms.errors.notFound,
            );
            expect(getFormOutlineMock).not.toHaveBeenCalled();
            expect(deleteFormMock).not.toHaveBeenCalled();
        });

        it("returns the outline failure of a notice's form without deleting", async () => {
            // Arrange
            findAllByConcessionIdMock.mockResolvedValue([awardNotice()]);
            const outlineFailure = failure({
                kind: failureKind.notFound,
                messageKeyword: "publicationForm.missing",
            });
            getFormOutlineMock.mockResolvedValue(outlineFailure);

            // Act
            const result = await deleteConcessionAwardNotice(
                procedureBornConcession(),
            );

            // Assert
            expect(result).toBe(outlineFailure);
            expect(deleteFormMock).not.toHaveBeenCalled();
            expect(deleteByIdMock).not.toHaveBeenCalled();
        });

        it.each([
            PublicationFormStatus.Submitting,
            PublicationFormStatus.Submitted,
            PublicationFormStatus.Published,
        ])(
            "rejects a notice whose form has reached %s, which is past the register's hands",
            async (status) => {
                // Arrange
                findAllByConcessionIdMock.mockResolvedValue([awardNotice()]);
                getFormOutlineMock.mockResolvedValue(success({ status }));

                // Act
                const result = await deleteConcessionAwardNotice(
                    procedureBornConcession(),
                );

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
                expect(result.error.messageKeyword).toBe(
                    str.concessions.errors.awardNoticeNotDeletable,
                );
                expect(deleteFormMock).not.toHaveBeenCalled();
                expect(deleteByIdMock).not.toHaveBeenCalled();
            },
        );

        it("rejects the whole Annex 4 set once one of its forms has left ready to submit", async () => {
            // Arrange
            const lotForm = awardNotice(
                ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
            );
            const tedNotice = awardNotice(
                ConcessionPublicationFormKey.TedAwardNotice,
            );
            findAllByConcessionIdMock.mockResolvedValue([lotForm, tedNotice]);
            getFormOutlineMock.mockImplementation(
                async (publicationFormId: string) =>
                    success({
                        status:
                            publicationFormId === tedNotice.publicationFormId
                                ? PublicationFormStatus.Submitting
                                : PublicationFormStatus.Draft,
                    }),
            );

            // Act
            const result = await deleteConcessionAwardNotice(
                annex4Concession(),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.awardNoticeNotDeletable,
            );
            expect(deleteFormMock).not.toHaveBeenCalled();
            expect(deleteByIdMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });

        it("reports not found when the notice disappears before its lock is taken", async () => {
            // Arrange
            const notice = awardNotice();
            findAllByConcessionIdMock.mockResolvedValue([notice]);
            findByIdForUpdateMock.mockResolvedValue(null);

            // Act
            const result = await deleteConcessionAwardNotice(
                procedureBornConcession(),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(findByIdForUpdateMock).toHaveBeenCalledWith(notice.id);
            expect(deleteFormMock).not.toHaveBeenCalled();
            expect(deleteByIdMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });

        it("rejects a notice that left ready to submit while waiting for its lock", async () => {
            // Arrange
            const notice = awardNotice();
            findAllByConcessionIdMock.mockResolvedValue([notice]);
            findByIdForUpdateMock.mockResolvedValue(notice);
            getFormOutlineMock
                .mockResolvedValueOnce(
                    success({ status: PublicationFormStatus.ReadyToSubmit }),
                )
                .mockResolvedValueOnce(
                    success({ status: PublicationFormStatus.Submitting }),
                );

            // Act
            const result = await deleteConcessionAwardNotice(
                procedureBornConcession(),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.awardNoticeNotDeletable,
            );
            expect(getFormOutlineMock).toHaveBeenCalledTimes(2);
            expect(deleteFormMock).not.toHaveBeenCalled();
            expect(deleteByIdMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });
});
