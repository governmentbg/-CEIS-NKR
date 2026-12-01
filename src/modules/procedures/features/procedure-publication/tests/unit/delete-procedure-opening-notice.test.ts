import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared";
import {
    BgPublicationFormKey,
    TedPublicationFormKey,
} from "@/building-blocks/publication-forms-shared/domain";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import type { Procedure } from "../../../procedure";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";
import { ProcedurePublicationStatus } from "../../domain/procedure-publication-status";
import type { ProcedurePublicationListRow } from "../../infrastructure/procedure-publication-read-only-repository";

const {
    writeLogMock,
    prepareCurrentUserOperationLogMock,
    findAllByProcedureIdMock,
    findByIdForUpdateMock,
    getFormOutlineMock,
    deleteProcedurePublicationsMock,
} = vi.hoisted(() => ({
    writeLogMock: vi.fn(),
    prepareCurrentUserOperationLogMock: vi.fn(),
    findAllByProcedureIdMock: vi.fn(),
    findByIdForUpdateMock: vi.fn(),
    getFormOutlineMock: vi.fn(),
    deleteProcedurePublicationsMock: vi.fn(),
}));

vi.mock("@/building-blocks/application-log", async (original) => ({
    ...(await original<typeof import("@/building-blocks/application-log")>()),
    prepareCurrentUserOperationLog: prepareCurrentUserOperationLogMock,
}));

vi.mock("@/building-blocks/infrastructure/database", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/infrastructure/database")
    >()),
    executeInTransactionForResult: (operation: () => unknown) => operation(),
}));

vi.mock("@/building-blocks/publication-forms-shared", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/publication-forms-shared")
    >()),
    publicationFormService: { getFormOutline: getFormOutlineMock },
}));

vi.mock(
    "../../infrastructure/procedure-publication-read-only-repository",
    () => ({
        procedurePublicationReadOnlyRepository: {
            findAllByProcedureId: findAllByProcedureIdMock,
        },
    }),
);

vi.mock("../../infrastructure/procedure-publication-repository", () => ({
    procedurePublicationRepository: {
        findByIdForUpdate: findByIdForUpdateMock,
    },
}));

vi.mock(
    "../../application/discard-procedure-publications/discard-procedure-publications",
    () => ({
        deleteProcedurePublications: deleteProcedurePublicationsMock,
    }),
);

const { deleteProcedureOpeningNotice } = await import(
    "../../application/delete-procedure-opening-notice/delete-procedure-opening-notice"
);

const procedureId = createUuid();
const procedure = {
    id: procedureId,
    isAmendment: false,
} as unknown as Procedure;
const amendment = {
    id: createUuid(),
    isAmendment: true,
} as unknown as Procedure;

function publicationRow(overrides: {
    readonly kind: ProcedurePublicationKind;
    readonly formKey?: string;
}): ProcedurePublicationListRow {
    return {
        id: createUuid(),
        publicationFormId: createUuid(),
        formKey: overrides.formKey ?? TedPublicationFormKey.ConcessionNotice,
        kind: overrides.kind,
        status: ProcedurePublicationStatus.Draft,
        correctsPublicationId: null,
        publicationNumber: null,
        publishedAt: null,
        stateGazetteIssueNumber: null,
        stateGazetteIssueDate: null,
        corrigendumNoticeDocumentId: null,
    };
}

function openingNotice(formKey?: string): ProcedurePublicationListRow {
    return publicationRow({
        kind: ProcedurePublicationKind.ConcessionNotice,
        formKey,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    prepareCurrentUserOperationLogMock.mockResolvedValue(writeLogMock);
    getFormOutlineMock.mockResolvedValue(
        success({ status: PublicationFormStatus.Draft }),
    );
    deleteProcedurePublicationsMock.mockResolvedValue(undefined);
});

describe("deleteProcedureOpeningNotice", () => {
    describe("success", () => {
        it.each([
            [
                PublicationFormStatus.Draft,
                TedPublicationFormKey.ConcessionNotice,
            ],
            [
                PublicationFormStatus.ReadyToSubmit,
                TedPublicationFormKey.PriorInformationNotice,
            ],
            [
                PublicationFormStatus.Draft,
                BgPublicationFormKey.ProcedureOpeningNotice,
            ],
        ])(
            "deletes the %s opening notice on %s once its row is locked, and logs the deletion",
            async (status, formKey) => {
                // Arrange
                const notice = openingNotice(formKey);
                findAllByProcedureIdMock.mockResolvedValue([notice]);
                findByIdForUpdateMock.mockResolvedValue(notice);
                getFormOutlineMock.mockResolvedValue(success({ status }));

                // Act
                const result = await deleteProcedureOpeningNotice(procedure);

                // Assert
                expectSuccessResult(result);
                expect(findAllByProcedureIdMock).toHaveBeenCalledWith(
                    procedureId,
                );
                expect(getFormOutlineMock).toHaveBeenCalledWith(
                    notice.publicationFormId,
                );
                expect(findByIdForUpdateMock).toHaveBeenCalledWith(notice.id);
                expect(deleteProcedurePublicationsMock).toHaveBeenCalledWith([
                    notice,
                ]);
                expect(writeLogMock).toHaveBeenCalledWith({
                    procedureId,
                    procedurePublicationId: notice.id,
                    formKey,
                });
            },
        );

        it("deletes only the opening notice when the procedure also holds corrigenda", async () => {
            // Arrange
            const corrigendum = publicationRow({
                kind: ProcedurePublicationKind.Corrigendum,
            });
            const notice = openingNotice();
            findAllByProcedureIdMock.mockResolvedValue([corrigendum, notice]);
            findByIdForUpdateMock.mockResolvedValue(notice);

            // Act
            const result = await deleteProcedureOpeningNotice(procedure);

            // Assert
            expectSuccessResult(result);
            expect(deleteProcedurePublicationsMock).toHaveBeenCalledWith([
                notice,
            ]);
            expect(writeLogMock).toHaveBeenCalledWith(
                expect.objectContaining({ procedurePublicationId: notice.id }),
            );
        });
    });

    describe("failure", () => {
        it("refuses an amendment, which owns no opening notice", async () => {
            // Act
            const result = await deleteProcedureOpeningNotice(amendment);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.openingNoticeNotDeletable,
            );
            expect(findAllByProcedureIdMock).not.toHaveBeenCalled();
            expect(deleteProcedurePublicationsMock).not.toHaveBeenCalled();
        });

        it("reports not found when the procedure has no opening notice", async () => {
            // Arrange
            findAllByProcedureIdMock.mockResolvedValue([
                publicationRow({ kind: ProcedurePublicationKind.Corrigendum }),
            ]);

            // Act
            const result = await deleteProcedureOpeningNotice(procedure);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.publicationForms.errors.notFound,
            );
            expect(getFormOutlineMock).not.toHaveBeenCalled();
            expect(deleteProcedurePublicationsMock).not.toHaveBeenCalled();
        });

        it("returns the outline failure of the notice's form without deleting", async () => {
            // Arrange
            findAllByProcedureIdMock.mockResolvedValue([openingNotice()]);
            const outlineFailure = failure({
                kind: failureKind.notFound,
                messageKeyword: "publicationForm.missing",
            });
            getFormOutlineMock.mockResolvedValue(outlineFailure);

            // Act
            const result = await deleteProcedureOpeningNotice(procedure);

            // Assert
            expect(result).toBe(outlineFailure);
            expect(deleteProcedurePublicationsMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });

        it.each([
            PublicationFormStatus.Submitting,
            PublicationFormStatus.Submitted,
            PublicationFormStatus.Published,
            PublicationFormStatus.PublicationFailed,
        ])("refuses a notice whose form is %s", async (status) => {
            // Arrange
            findAllByProcedureIdMock.mockResolvedValue([openingNotice()]);
            getFormOutlineMock.mockResolvedValue(success({ status }));

            // Act
            const result = await deleteProcedureOpeningNotice(procedure);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.openingNoticeNotDeletable,
            );
            expect(findByIdForUpdateMock).not.toHaveBeenCalled();
            expect(deleteProcedurePublicationsMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });

        it("reports not found when the notice disappears before its lock is taken", async () => {
            // Arrange
            const notice = openingNotice();
            findAllByProcedureIdMock.mockResolvedValue([notice]);
            findByIdForUpdateMock.mockResolvedValue(null);

            // Act
            const result = await deleteProcedureOpeningNotice(procedure);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(findByIdForUpdateMock).toHaveBeenCalledWith(notice.id);
            expect(deleteProcedurePublicationsMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });

        it("refuses a notice that left for a publisher while waiting for its lock", async () => {
            // Arrange
            const notice = openingNotice();
            findAllByProcedureIdMock.mockResolvedValue([notice]);
            findByIdForUpdateMock.mockResolvedValue(notice);
            getFormOutlineMock
                .mockResolvedValueOnce(
                    success({ status: PublicationFormStatus.Draft }),
                )
                .mockResolvedValueOnce(
                    success({ status: PublicationFormStatus.Submitting }),
                );

            // Act
            const result = await deleteProcedureOpeningNotice(procedure);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.openingNoticeNotDeletable,
            );
            expect(getFormOutlineMock).toHaveBeenCalledTimes(2);
            expect(deleteProcedurePublicationsMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });
});
