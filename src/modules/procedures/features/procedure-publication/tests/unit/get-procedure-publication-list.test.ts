import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    BgPublicationFormKey,
    PublicationFormStatus,
    TedPublicationFormKey,
} from "@/building-blocks/publication-forms-shared";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { ConcessionSubjectType } from "../../../procedure/domain/concession-subject-type";
import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import { ServicesSubType } from "../../../procedure/domain/services-sub-type";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";
import { ProcedurePublicationStatus } from "../../domain/procedure-publication-status";

const {
    getProcedureMock,
    getFormOutlineMock,
    supportsCorrigendumMock,
    findAllByProcedureIdMock,
} = vi.hoisted(() => ({
    getProcedureMock: vi.fn(),
    getFormOutlineMock: vi.fn(),
    supportsCorrigendumMock: vi.fn(),
    findAllByProcedureIdMock: vi.fn(),
}));

// The opening-notice routing reads the subject enum through the same barrel,
// so the mock carries it alongside the stubbed read.
vi.mock("../../../procedure", async () => ({
    getProcedure: getProcedureMock,
    ConcessionSubjectType: (
        await import("../../../procedure/domain/concession-subject-type")
    ).ConcessionSubjectType,
}));
vi.mock("@/building-blocks/publication-forms-shared", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/publication-forms-shared")
    >()),
    publicationFormService: {
        getFormOutline: getFormOutlineMock,
        supportsCorrigendum: supportsCorrigendumMock,
    },
}));
vi.mock(
    "../../infrastructure/procedure-publication-read-only-repository",
    () => ({
        procedurePublicationReadOnlyRepository: {
            findAllByProcedureId: findAllByProcedureIdMock,
        },
    }),
);

const { getProcedurePublicationList } = await import(
    "../../application/get-procedure-publication-list/get-procedure-publication-list"
);

const procedureId = createUuid();
const originalProcedureId = createUuid();
const sectionId = createUuid();
const supportedFormKey = "form-supported";
const earlierDate = new Date("2026-03-01T00:00:00.000Z");
const laterDate = new Date("2026-03-02T00:00:00.000Z");

function amendment() {
    return {
        id: procedureId,
        concedentOrganizationId: createUuid(),
        concessionName: "Amended concession",
        status: "DRAFT",
        isAboveEuropeanThreshold: false,
        isAmendment: true,
        publicationOwningProcedureId: originalProcedureId,
        concessionSubjectType: null,
        constructionSubTypes: [],
        servicesSubTypes: [],
    };
}

// A procedure that owns its publications directly, as every procedure but an
// amendment does.
function original() {
    return {
        ...amendment(),
        isAmendment: false,
        publicationOwningProcedureId: procedureId,
    };
}

function publishedNotice(overrides: {
    formKey: string;
    publishedAt: Date | null;
}) {
    return {
        id: createUuid(),
        publicationFormId: createUuid(),
        formKey: overrides.formKey,
        kind: ProcedurePublicationKind.ConcessionNotice,
        status: ProcedurePublicationStatus.Published,
        correctsPublicationId: null,
        publicationNumber: null,
        publishedAt: overrides.publishedAt,
        stateGazetteIssueNumber: null,
        stateGazetteIssueDate: null,
    };
}

function draftRow(kind: ProcedurePublicationKind) {
    return {
        ...publishedNotice({
            formKey: TedPublicationFormKey.ConcessionNotice,
            publishedAt: null,
        }),
        kind,
        status: ProcedurePublicationStatus.Draft,
    };
}

function outlineOf(
    sections: { id: string }[],
    status: PublicationFormStatus = PublicationFormStatus.Published,
) {
    return success({
        formKey: TedPublicationFormKey.ConcessionNotice,
        status,
        sections,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    getProcedureMock.mockResolvedValue(amendment());
    findAllByProcedureIdMock.mockResolvedValue([]);
    getFormOutlineMock.mockResolvedValue(outlineOf([{ id: sectionId }]));
    supportsCorrigendumMock.mockImplementation(
        (formKey: string) => formKey === supportedFormKey,
    );
});

describe("getProcedurePublicationList", () => {
    describe("failure", () => {
        it("returns a not-found failure for an unknown procedure", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result = await getProcedurePublicationList(procedureId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(findAllByProcedureIdMock).not.toHaveBeenCalled();
        });
    });

    describe("success", () => {
        it("offers to create the notice of a draft procedure without publications", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue({
                ...amendment(),
                isAmendment: false,
                isMigrated: false,
            });

            // Act
            const result = await getProcedurePublicationList(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.canCreatePublication).toBe(true);
        });

        it("returns false for creating a notice for a migrated completed procedure and flags it as migrated", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue({
                ...amendment(),
                status: ProcedureStatus.Completed,
                isAmendment: false,
                isMigrated: true,
            });

            // Act
            const result = await getProcedurePublicationList(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.canCreatePublication).toBe(false);
            expect(result.value.procedure.isMigrated).toBe(true);
        });

        it("returns false for creating a notice for an amendment", async () => {
            // Act
            const result = await getProcedurePublicationList(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.canCreatePublication).toBe(false);
        });

        it("lists a publication whose form outline cannot be read as a placeholder without a status", async () => {
            // Arrange
            const publishedAt = earlierDate;
            const notice = publishedNotice({
                formKey: TedPublicationFormKey.ConcessionNotice,
                publishedAt,
            });
            getProcedureMock.mockResolvedValue(original());
            findAllByProcedureIdMock.mockResolvedValue([notice]);
            getFormOutlineMock.mockResolvedValue(
                failure({
                    kind: failureKind.notFound,
                    messageKeyword: str.procedures.errors.notFound,
                }),
            );

            // Act
            const result = await getProcedurePublicationList(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.publications).toEqual([
                {
                    procedurePublicationId: notice.id,
                    kind: ProcedurePublicationKind.ConcessionNotice,
                    formTitleKeyword: str.procedures.detail.nav.publicationForm,
                    status: null,
                    firstSectionId: null,
                    publishedAt,
                    correctsPublicationId: null,
                    correctedPublicationPublishedAt: null,
                    stateGazetteIssue: null,
                    publicationNumber: null,
                    isDeletable: false,
                    isMigrated: false,
                    hasDocument: false,
                    hasConsolidatedVersion: false,
                },
            ]);
        });

        it("reports no first section for a form outline without sections", async () => {
            // Arrange
            const notice = publishedNotice({
                formKey: TedPublicationFormKey.ConcessionNotice,
                publishedAt: earlierDate,
            });
            getProcedureMock.mockResolvedValue(original());
            findAllByProcedureIdMock.mockResolvedValue([notice]);
            getFormOutlineMock.mockResolvedValue(outlineOf([]));

            // Act
            const result = await getProcedurePublicationList(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.publications[0]?.firstSectionId).toBeNull();
        });

        it("offers the Bulgarian national form to a procedure below the threshold", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(original());

            // Act
            const result = await getProcedurePublicationList(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.openingNoticeAvailability).toEqual({
                kind: "available",
                formKey: BgPublicationFormKey.ProcedureOpeningNotice,
            });
        });

        it("offers the regime choice to a mixed services subject above the threshold", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue({
                ...original(),
                isAboveEuropeanThreshold: true,
                concessionSubjectType: ConcessionSubjectType.Services,
                servicesSubTypes: [
                    ServicesSubType.SocialAnnex3,
                    ServicesSubType.Business,
                ],
            });

            // Act
            const result = await getProcedurePublicationList(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.openingNoticeAvailability).toEqual({
                kind: "requiresRegimeChoice",
                candidateFormKeys: [
                    TedPublicationFormKey.PriorInformationNotice,
                    TedPublicationFormKey.ConcessionNotice,
                ],
            });
        });

        it("requires the subject of a procedure above the threshold before offering a form", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue({
                ...original(),
                isAboveEuropeanThreshold: true,
            });

            // Act
            const result = await getProcedurePublicationList(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.openingNoticeAvailability).toEqual({
                kind: "subjectRequired",
            });
        });

        it.each([
            PublicationFormStatus.Draft,
            PublicationFormStatus.ReadyToSubmit,
        ])(
            "marks the procedure's own %s opening notice deletable",
            async (status) => {
                // Arrange
                const notice = draftRow(
                    ProcedurePublicationKind.ConcessionNotice,
                );
                getProcedureMock.mockResolvedValue(original());
                findAllByProcedureIdMock.mockResolvedValue([notice]);
                getFormOutlineMock.mockResolvedValue(
                    outlineOf([{ id: sectionId }], status),
                );

                // Act
                const result = await getProcedurePublicationList(procedureId);

                // Assert
                expectSuccessResult(result);
                expect(result.value.publications).toEqual([
                    expect.objectContaining({
                        procedurePublicationId: notice.id,
                        isDeletable: true,
                    }),
                ]);
            },
        );

        it("marks an opening notice that left for a publisher not deletable", async () => {
            // Arrange
            const notice = draftRow(ProcedurePublicationKind.ConcessionNotice);
            getProcedureMock.mockResolvedValue(original());
            findAllByProcedureIdMock.mockResolvedValue([notice]);
            getFormOutlineMock.mockResolvedValue(
                outlineOf([{ id: sectionId }], PublicationFormStatus.Submitted),
            );

            // Act
            const result = await getProcedurePublicationList(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.publications[0]?.isDeletable).toBe(false);
        });

        it("marks a draft corrigendum not deletable", async () => {
            // Arrange
            const corrigendum = draftRow(ProcedurePublicationKind.Corrigendum);
            getProcedureMock.mockResolvedValue(original());
            findAllByProcedureIdMock.mockResolvedValue([corrigendum]);
            getFormOutlineMock.mockResolvedValue(
                outlineOf([{ id: sectionId }], PublicationFormStatus.Draft),
            );

            // Act
            const result = await getProcedurePublicationList(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.publications[0]?.isDeletable).toBe(false);
        });

        it("marks the original's draft notice not deletable when an amendment reads its history", async () => {
            // Arrange
            const notice = draftRow(ProcedurePublicationKind.ConcessionNotice);
            findAllByProcedureIdMock.mockImplementation(async (id: string) =>
                id === originalProcedureId ? [notice] : [],
            );
            getFormOutlineMock.mockResolvedValue(
                outlineOf([{ id: sectionId }], PublicationFormStatus.Draft),
            );

            // Act
            const result = await getProcedurePublicationList(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.publications).toEqual([
                expect.objectContaining({
                    procedurePublicationId: notice.id,
                    isDeletable: false,
                }),
            ]);
        });

        it("keeps the dated notice as the corrigendum baseline over a later-created notice without a publication date", async () => {
            // Arrange
            const datedNotice = publishedNotice({
                formKey: supportedFormKey,
                publishedAt: laterDate,
            });
            const undatedNotice = publishedNotice({
                formKey: "form-unsupported",
                publishedAt: null,
            });
            findAllByProcedureIdMock.mockImplementation(async (id: string) =>
                id === originalProcedureId ? [datedNotice, undatedNotice] : [],
            );

            // Act
            const result = await getProcedurePublicationList(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.canCreateCorrigendum).toBe(true);
            expect(supportsCorrigendumMock).toHaveBeenCalledWith(
                supportedFormKey,
            );
        });

        it("keeps the notice published latest as the corrigendum baseline over an earlier-published later-created one", async () => {
            // Arrange
            const latestPublished = publishedNotice({
                formKey: supportedFormKey,
                publishedAt: laterDate,
            });
            const earlierPublished = publishedNotice({
                formKey: "form-unsupported",
                publishedAt: earlierDate,
            });
            findAllByProcedureIdMock.mockImplementation(async (id: string) =>
                id === originalProcedureId
                    ? [latestPublished, earlierPublished]
                    : [],
            );

            // Act
            const result = await getProcedurePublicationList(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.canCreateCorrigendum).toBe(true);
            expect(supportsCorrigendumMock).toHaveBeenCalledWith(
                supportedFormKey,
            );
        });

        it("moves the corrigendum baseline to a later-created notice that was published later", async () => {
            // Arrange
            const earlierPublished = publishedNotice({
                formKey: "form-unsupported",
                publishedAt: earlierDate,
            });
            const latestPublished = publishedNotice({
                formKey: supportedFormKey,
                publishedAt: laterDate,
            });
            findAllByProcedureIdMock.mockImplementation(async (id: string) =>
                id === originalProcedureId
                    ? [earlierPublished, latestPublished]
                    : [],
            );

            // Act
            const result = await getProcedurePublicationList(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.canCreateCorrigendum).toBe(true);
            expect(supportsCorrigendumMock).toHaveBeenCalledWith(
                supportedFormKey,
            );
        });

        it("offers a corrigendum of the legacy TED notice to an amendment of a migrated above-threshold procedure", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue({
                ...amendment(),
                isAboveEuropeanThreshold: true,
                isRepeat: false,
                legacyOjsNumber: "2021/S 241-634512",
            });
            supportsCorrigendumMock.mockImplementation(
                (formKey: string) =>
                    formKey === TedPublicationFormKey.ConcessionNotice,
            );

            // Act
            const result = await getProcedurePublicationList(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.canCreateCorrigendum).toBe(true);
            expect(supportsCorrigendumMock).toHaveBeenCalledWith(
                TedPublicationFormKey.ConcessionNotice,
            );
        });

        it("returns false for a corrigendum of an amendment whose original has neither a published notice nor a legacy OJ S number", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue({
                ...amendment(),
                isAboveEuropeanThreshold: true,
                isRepeat: false,
                legacyOjsNumber: null,
            });
            supportsCorrigendumMock.mockReturnValue(true);

            // Act
            const result = await getProcedurePublicationList(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.canCreateCorrigendum).toBe(false);
        });

        it("takes a notice with a publication date over an earlier-created one published without a date", async () => {
            // Arrange
            const undatedNotice = publishedNotice({
                formKey: "form-unsupported",
                publishedAt: null,
            });
            const datedNotice = publishedNotice({
                formKey: supportedFormKey,
                publishedAt: earlierDate,
            });
            findAllByProcedureIdMock.mockImplementation(async (id: string) =>
                id === originalProcedureId ? [undatedNotice, datedNotice] : [],
            );

            // Act
            const result = await getProcedurePublicationList(procedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.canCreateCorrigendum).toBe(true);
            expect(supportsCorrigendumMock).toHaveBeenCalledWith(
                supportedFormKey,
            );
        });
    });
});
