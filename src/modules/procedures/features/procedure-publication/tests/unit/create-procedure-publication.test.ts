import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    BgPublicationFormKey,
    TedPublicationFormKey,
} from "@/building-blocks/publication-forms-shared/domain";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import type { Procedure } from "../../../procedure";
import { ConcessionSubjectType } from "../../../procedure/domain/concession-subject-type";
import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import { ServicesSubType } from "../../../procedure/domain/services-sub-type";

const {
    findByProcedureIdMock,
    getConcedentProfileMock,
    createFormMock,
    syncBoundValuesMock,
    getFirstSectionIdMock,
    createLinkMock,
    procedureBindingResolverMock,
    getProcedureForUpdateMock,
} = vi.hoisted(() => ({
    findByProcedureIdMock: vi.fn(),
    getConcedentProfileMock: vi.fn(),
    createFormMock: vi.fn(),
    syncBoundValuesMock: vi.fn(),
    getFirstSectionIdMock: vi.fn(),
    createLinkMock: vi.fn(),
    procedureBindingResolverMock: vi.fn(),
    getProcedureForUpdateMock: vi.fn(),
}));

vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        executeInTransaction: <T>(work: () => Promise<T>) => work(),
    }),
);
vi.mock("@/modules/core/contract", () => ({
    getConcedentPublicationProfile: getConcedentProfileMock,
}));
vi.mock(
    "../../infrastructure/procedure-publication-read-only-repository",
    () => ({
        procedurePublicationReadOnlyRepository: {
            findByProcedureId: findByProcedureIdMock,
        },
    }),
);
vi.mock("../../infrastructure/procedure-publication-repository", () => ({
    procedurePublicationRepository: { create: createLinkMock },
}));
vi.mock(
    "@/building-blocks/publication-forms-shared",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/publication-forms-shared")
        >()),
        publicationFormService: {
            createForm: createFormMock,
            syncBoundValues: syncBoundValuesMock,
            getFirstSectionId: getFirstSectionIdMock,
        },
    }),
);
vi.mock("../../../procedure", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../../procedure")>()),
    getProcedureForUpdate: getProcedureForUpdateMock,
}));
vi.mock("../../application/procedure-binding-resolver", () => ({
    createProcedureBindingResolver: procedureBindingResolverMock,
}));

const { createProcedurePublication } = await import(
    "../../application/create-procedure-publication/create-procedure-publication"
);

const procedureId = createUuid();
const concedentOrganizationId = createUuid();
const publicationFormId = createUuid();
const bindingResolver = { resolve: async () => ({}) };
const procedure = {
    id: procedureId,
    concedentOrganizationId,
    status: ProcedureStatus.Draft,
    isAmendment: false,
    isAboveEuropeanThreshold: false,
    concessionSubjectType: null,
    constructionSubTypes: [],
    servicesSubTypes: [],
} as unknown as Procedure;

function servicesProcedureAboveThreshold(
    servicesSubTypes: readonly ServicesSubType[],
): Procedure {
    return {
        ...procedure,
        isAboveEuropeanThreshold: true,
        concessionSubjectType: ConcessionSubjectType.Services,
        servicesSubTypes,
    } as unknown as Procedure;
}

beforeEach(() => {
    vi.clearAllMocks();
    findByProcedureIdMock.mockResolvedValue(null);
    getConcedentProfileMock.mockResolvedValue(null);
    createFormMock.mockResolvedValue(success({ formId: publicationFormId }));
    getFirstSectionIdMock.mockResolvedValue("section-1");
    procedureBindingResolverMock.mockReturnValue(bindingResolver);
    getProcedureForUpdateMock.mockResolvedValue(procedure);
});

describe("createProcedurePublication", () => {
    describe("failure", () => {
        it("refuses to publish an amendment as a new concession notice", async () => {
            // Arrange
            const amendment = { ...procedure, isAmendment: true } as Procedure;

            // Act
            const result = await createProcedurePublication({
                procedure: amendment,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.amendmentCannotGoLive,
            );
            expect(createFormMock).not.toHaveBeenCalled();
        });

        it("refuses to create a notice for a procedure that is no longer a draft", async () => {
            // Arrange
            const completedProcedure = {
                ...procedure,
                status: ProcedureStatus.Completed,
            } as Procedure;

            // Act
            const result = await createProcedurePublication({
                procedure: completedProcedure,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notInDraftStatus,
            );
            expect(createFormMock).not.toHaveBeenCalled();
            expect(createLinkMock).not.toHaveBeenCalled();
        });

        it("refuses an above-threshold procedure whose subject is not answered yet", async () => {
            // Arrange
            const unansweredSubject = {
                ...procedure,
                isAboveEuropeanThreshold: true,
            } as unknown as Procedure;

            // Act
            const result = await createProcedurePublication({
                procedure: unansweredSubject,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.openingNoticeSubjectMissing,
            );
            expect(createFormMock).not.toHaveBeenCalled();
        });

        it("refuses a mixed subject above the threshold without a chosen form", async () => {
            // Arrange
            const mixedSubject = servicesProcedureAboveThreshold([
                ServicesSubType.SocialAnnex3,
                ServicesSubType.Business,
            ]);

            // Act
            const result = await createProcedurePublication({
                procedure: mixedSubject,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.openingNoticeFormChoiceMissing,
            );
            expect(createFormMock).not.toHaveBeenCalled();
        });

        it("refuses a mixed subject above the threshold with a form outside the two candidates", async () => {
            // Arrange
            const mixedSubject = servicesProcedureAboveThreshold([
                ServicesSubType.SocialAnnex3,
                ServicesSubType.Business,
            ]);

            // Act
            const result = await createProcedurePublication({
                procedure: mixedSubject,
                formKey: BgPublicationFormKey.ProcedureOpeningNotice,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.openingNoticeFormNotApplicable,
            );
            expect(createFormMock).not.toHaveBeenCalled();
        });

        it("refuses a posted form that differs from the one a single-regime subject routes to", async () => {
            // Arrange
            const standardRegimeSubject = servicesProcedureAboveThreshold([
                ServicesSubType.Business,
            ]);

            // Act
            const result = await createProcedurePublication({
                procedure: standardRegimeSubject,
                formKey: TedPublicationFormKey.PriorInformationNotice,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.openingNoticeFormNotApplicable,
            );
            expect(createFormMock).not.toHaveBeenCalled();
        });

        it("returns the form creation failure without recording a link", async () => {
            // Arrange
            const creationFailure = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.notFound,
            });
            createFormMock.mockResolvedValue(creationFailure);

            // Act
            const result = await createProcedurePublication({ procedure });

            // Assert
            expect(result).toBe(creationFailure);
            expect(createLinkMock).not.toHaveBeenCalled();
        });

        it("returns the link failure without binding the form when the form id is not a uuid", async () => {
            // Arrange
            createFormMock.mockResolvedValue(success({ formId: "not-a-uuid" }));

            // Act
            const result = await createProcedurePublication({ procedure });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(createLinkMock).not.toHaveBeenCalled();
            expect(syncBoundValuesMock).not.toHaveBeenCalled();
        });

        it("returns a not-found failure without creating a form when the procedure row vanishes under the lock", async () => {
            // Arrange
            getProcedureForUpdateMock.mockResolvedValue(null);

            // Act
            const result = await createProcedurePublication({ procedure });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(getProcedureForUpdateMock).toHaveBeenCalledWith(procedureId);
            expect(createFormMock).not.toHaveBeenCalled();
            expect(createLinkMock).not.toHaveBeenCalled();
        });

        it("decides the form on the locked procedure, refusing a subject that turned mixed after the pre-check", async () => {
            // Arrange
            const preReadOnlySocialSubject = servicesProcedureAboveThreshold([
                ServicesSubType.SocialAnnex3,
            ]);
            const lockedMixedSubject = servicesProcedureAboveThreshold([
                ServicesSubType.SocialAnnex3,
                ServicesSubType.Business,
            ]);
            getProcedureForUpdateMock.mockResolvedValue(lockedMixedSubject);

            // Act
            const result = await createProcedurePublication({
                procedure: preReadOnlySocialSubject,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.openingNoticeFormChoiceMissing,
            );
            expect(getProcedureForUpdateMock).toHaveBeenCalledWith(procedureId);
            expect(createFormMock).not.toHaveBeenCalled();
            expect(createLinkMock).not.toHaveBeenCalled();
        });
    });

    describe("success", () => {
        it("returns the existing publication without creating a form again", async () => {
            // Arrange
            findByProcedureIdMock.mockResolvedValue({
                id: createUuid(),
                publicationFormId,
            });

            // Act
            const result = await createProcedurePublication({ procedure });

            // Assert
            expectSuccessResult(result);
            expect(createFormMock).not.toHaveBeenCalled();
            expect(result.value.publicationFormId).toBe(publicationFormId);
        });

        it("returns the existing publication whatever form the caller posts", async () => {
            // Arrange
            findByProcedureIdMock.mockResolvedValue({
                id: createUuid(),
                publicationFormId,
            });

            // Act
            const result = await createProcedurePublication({
                procedure,
                formKey: TedPublicationFormKey.ConcessionNotice,
            });

            // Assert
            expectSuccessResult(result);
            expect(createFormMock).not.toHaveBeenCalled();
            expect(result.value.publicationFormId).toBe(publicationFormId);
        });

        it("returns a publication a concurrent create linked before the lock was taken without creating a form", async () => {
            // Arrange
            const concurrentPublicationId = createUuid();
            findByProcedureIdMock
                .mockResolvedValueOnce(null)
                .mockResolvedValueOnce({
                    id: concurrentPublicationId,
                    publicationFormId,
                });

            // Act
            const result = await createProcedurePublication({ procedure });

            // Assert
            expectSuccessResult(result);
            expect(getProcedureForUpdateMock).toHaveBeenCalledWith(procedureId);
            expect(findByProcedureIdMock).toHaveBeenCalledTimes(2);
            expect(createFormMock).not.toHaveBeenCalled();
            expect(createLinkMock).not.toHaveBeenCalled();
            expect(result.value).toEqual({
                procedurePublicationId: concurrentPublicationId,
                publicationFormId,
                firstSectionId: "section-1",
            });
        });

        it("creates the publication form seeded from the concedent profile and binds it to the locked procedure", async () => {
            // Arrange
            const lockedProcedure = { ...procedure } as Procedure;
            getProcedureForUpdateMock.mockResolvedValue(lockedProcedure);

            // Act
            const result = await createProcedurePublication({ procedure });

            // Assert
            expectSuccessResult(result);
            expect(createFormMock).toHaveBeenCalledWith({
                formKey: BgPublicationFormKey.ProcedureOpeningNotice,
                seed: {},
            });
            expect(createLinkMock).toHaveBeenCalledWith(
                expect.objectContaining({ procedureId, publicationFormId }),
            );
            expect(getProcedureForUpdateMock).toHaveBeenCalledWith(procedureId);
            expect(procedureBindingResolverMock.mock.calls[0]?.[0]).toBe(
                lockedProcedure,
            );
            expect(syncBoundValuesMock).toHaveBeenCalledWith(
                publicationFormId,
                bindingResolver,
            );
            expect(result.value).toEqual({
                procedurePublicationId: expect.any(String),
                publicationFormId,
                firstSectionId: "section-1",
            });
        });

        it("mints the prior information notice for a subject made only of social services above the threshold", async () => {
            // Arrange
            const onlySocialSubject = servicesProcedureAboveThreshold([
                ServicesSubType.SocialAnnex3,
            ]);
            getProcedureForUpdateMock.mockResolvedValue(onlySocialSubject);

            // Act
            const result = await createProcedurePublication({
                procedure: onlySocialSubject,
            });

            // Assert
            expectSuccessResult(result);
            expect(createFormMock).toHaveBeenCalledWith({
                formKey: TedPublicationFormKey.PriorInformationNotice,
                seed: {},
            });
            expect(createLinkMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    procedureId,
                    formKey: TedPublicationFormKey.PriorInformationNotice,
                }),
            );
        });

        it("mints the form the officer chose for a mixed subject above the threshold", async () => {
            // Arrange
            const mixedSubject = servicesProcedureAboveThreshold([
                ServicesSubType.SocialAnnex3,
                ServicesSubType.Business,
            ]);
            const formKey = TedPublicationFormKey.ConcessionNotice;
            getProcedureForUpdateMock.mockResolvedValue(mixedSubject);

            // Act
            const result = await createProcedurePublication({
                procedure: mixedSubject,
                formKey,
            });

            // Assert
            expectSuccessResult(result);
            expect(createFormMock).toHaveBeenCalledWith({ formKey, seed: {} });
            expect(createLinkMock).toHaveBeenCalledWith(
                expect.objectContaining({ procedureId, formKey }),
            );
        });

        it("mints the form the locked procedure routes to when its subject changed after the pre-check", async () => {
            // Arrange
            const preReadStandardSubject = servicesProcedureAboveThreshold([
                ServicesSubType.Business,
            ]);
            const lockedOnlySocialSubject = servicesProcedureAboveThreshold([
                ServicesSubType.SocialAnnex3,
            ]);
            getProcedureForUpdateMock.mockResolvedValue(
                lockedOnlySocialSubject,
            );

            // Act
            const result = await createProcedurePublication({
                procedure: preReadStandardSubject,
            });

            // Assert
            expectSuccessResult(result);
            expect(createFormMock).toHaveBeenCalledWith({
                formKey: TedPublicationFormKey.PriorInformationNotice,
                seed: {},
            });
            expect(createLinkMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    procedureId,
                    formKey: TedPublicationFormKey.PriorInformationNotice,
                }),
            );
            expect(procedureBindingResolverMock.mock.calls[0]?.[0]).toBe(
                lockedOnlySocialSubject,
            );
        });
    });
});
