import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { ConcessionNoticeRegime } from "@/building-blocks/domain/concession-notice-regime";
import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { ConcessionStatus } from "../../../concession/domain/concession-status";
import { ConcessionServicesSubType } from "../../../concession/domain/concession-subject-sub-type";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";
import {
    buildConcession,
    buildConcessionPublication,
} from "./concession-publication-fixtures";

const {
    findAllByConcessionIdMock,
    createLinkMock,
    createFormMock,
    syncBoundValuesMock,
    getFirstSectionIdMock,
    resolveFormMock,
    getConcedentPublicationProfileMock,
    preloadResolverMock,
    findByIdForUpdateMock,
} = vi.hoisted(() => ({
    findAllByConcessionIdMock: vi.fn(),
    createLinkMock: vi.fn(),
    createFormMock: vi.fn(),
    syncBoundValuesMock: vi.fn(),
    getFirstSectionIdMock: vi.fn(),
    resolveFormMock: vi.fn(),
    getConcedentPublicationProfileMock: vi.fn(),
    preloadResolverMock: vi.fn(),
    findByIdForUpdateMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: (operation: () => unknown) => operation(),
    registerAuditActorSessionResolver: vi.fn(),
}));

vi.mock("@/building-blocks/publication-forms-shared", () => ({
    publicationFormService: {
        createForm: createFormMock,
        syncBoundValues: syncBoundValuesMock,
        getFirstSectionId: getFirstSectionIdMock,
    },
}));

vi.mock("@/modules/core/contract", () => ({
    getConcedentPublicationProfile: getConcedentPublicationProfileMock,
}));

vi.mock(
    "../../infrastructure/concession-publication-read-only-repository",
    () => ({
        concessionPublicationReadOnlyRepository: {
            findAllByConcessionId: findAllByConcessionIdMock,
        },
    }),
);

vi.mock("../../../concession/infrastructure/concession-repository", () => ({
    concessionRepository: { findByIdForUpdate: findByIdForUpdateMock },
}));

vi.mock("../../infrastructure/concession-publication-repository", () => ({
    concessionPublicationRepository: { create: createLinkMock },
}));

vi.mock("../../application/concession-binding-resolver", () => ({
    preloadConcessionBindingResolver: preloadResolverMock,
}));

vi.mock(
    "../../application/resolve-concession-publication-form/resolve-concession-publication-form",
    () => ({
        resolveConcessionPublicationForm: resolveFormMock,
    }),
);

const { createConcessionPublication } = await import(
    "../../application/create-concession-publication/create-concession-publication"
);

const concession = buildConcession({
    origin: ConcessionOrigin.Annex4Exception,
    isAboveEuropeanThreshold: true,
});
const firstFormKey = ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot;
const secondFormKey = ConcessionPublicationFormKey.TedAwardNotice;
// A services concession made of Приложение № 3 services and others, whose
// award notice's regime the register leaves to the officer.
const mixedSubjectConcession = buildConcession({
    procedureId: createUuid(),
    isAboveEuropeanThreshold: true,
    servicesSubTypes: [
        ConcessionServicesSubType.SocialAnnex3,
        ConcessionServicesSubType.Business,
    ],
});

const lockableConcessions = [concession, mixedSubjectConcession];

function existingAwardLink(formKey: ConcessionPublicationFormKey) {
    return buildConcessionPublication({
        concessionId: concession.id,
        formKey,
        kind: ConcessionPublicationKind.AwardNotice,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    findAllByConcessionIdMock.mockResolvedValue([]);
    getConcedentPublicationProfileMock.mockResolvedValue(null);
    preloadResolverMock.mockResolvedValue({ resolve: vi.fn() });
    createFormMock.mockImplementation(async () =>
        success({ formId: createUuid() }),
    );
    getFirstSectionIdMock.mockResolvedValue(null);
    createLinkMock.mockResolvedValue(undefined);
    syncBoundValuesMock.mockResolvedValue(success());
    findByIdForUpdateMock.mockImplementation(
        async (concessionId: string) =>
            lockableConcessions.find(
                (lockable) => lockable.id === concessionId,
            ) ?? null,
    );
});

describe("createConcessionPublication", () => {
    describe("success", () => {
        it("creates and links each missing form, then returns the first form's section", async () => {
            // Arrange
            resolveFormMock.mockResolvedValue({
                kind: "available",
                formKeys: [firstFormKey, secondFormKey],
            });
            const firstFormId = createUuid();
            const secondFormId = createUuid();
            createFormMock
                .mockResolvedValueOnce(success({ formId: firstFormId }))
                .mockResolvedValueOnce(success({ formId: secondFormId }));
            const firstSectionId = createUuid();
            getFirstSectionIdMock.mockResolvedValue(firstSectionId);

            // Act
            const result = await createConcessionPublication({ concession });

            // Assert
            expectSuccessResult(result);
            expect(createFormMock).toHaveBeenCalledTimes(2);
            expect(createFormMock).toHaveBeenCalledWith({
                formKey: firstFormKey,
                seed: expect.any(Object),
            });
            expect(createLinkMock).toHaveBeenCalledTimes(2);
            const [firstLink] = createLinkMock.mock.calls[0];
            expect(firstLink.concessionId).toBe(concession.id);
            expect(firstLink.publicationFormId).toBe(firstFormId);
            expect(firstLink.formKey).toBe(firstFormKey);
            expect(syncBoundValuesMock).toHaveBeenCalledWith(
                firstFormId,
                expect.anything(),
            );
            expect(getFirstSectionIdMock).toHaveBeenCalledWith(firstFormId);
            expect(findByIdForUpdateMock).toHaveBeenCalledWith(concession.id);
            expect(result.value).toEqual({
                concessionPublicationId: firstLink.id,
                publicationFormId: firstFormId,
                firstSectionId,
            });
        });

        it("returns the existing award link without creating forms when every form exists", async () => {
            // Arrange
            const existing = existingAwardLink(firstFormKey);
            findAllByConcessionIdMock.mockResolvedValue([existing]);
            resolveFormMock.mockResolvedValue({
                kind: "available",
                formKeys: [firstFormKey],
            });

            // Act
            const result = await createConcessionPublication({ concession });

            // Assert
            expectSuccessResult(result);
            expect(createFormMock).not.toHaveBeenCalled();
            expect(createLinkMock).not.toHaveBeenCalled();
            expect(result.value.concessionPublicationId).toBe(existing.id);
            expect(result.value.publicationFormId).toBe(
                existing.publicationFormId,
            );
        });

        it("returns the existing award link when the form is not implemented for this concession", async () => {
            // Arrange
            const existing = existingAwardLink(firstFormKey);
            findAllByConcessionIdMock.mockResolvedValue([existing]);
            resolveFormMock.mockResolvedValue({
                kind: "notImplemented",
                formKey: secondFormKey,
                formKeys: [],
            });

            // Act
            const result = await createConcessionPublication({ concession });

            // Assert
            expectSuccessResult(result);
            expect(createFormMock).not.toHaveBeenCalled();
            expect(result.value.concessionPublicationId).toBe(existing.id);
        });

        it("keeps the existing link of the first form and creates only the missing one", async () => {
            // Arrange
            const existing = existingAwardLink(firstFormKey);
            findAllByConcessionIdMock.mockResolvedValue([existing]);
            resolveFormMock.mockResolvedValue({
                kind: "available",
                formKeys: [firstFormKey, secondFormKey],
            });

            // Act
            const result = await createConcessionPublication({ concession });

            // Assert
            expectSuccessResult(result);
            expect(createFormMock).toHaveBeenCalledTimes(1);
            expect(createFormMock).toHaveBeenCalledWith({
                formKey: secondFormKey,
                seed: expect.any(Object),
            });
            expect(createLinkMock).toHaveBeenCalledTimes(1);
            expect(result.value.concessionPublicationId).toBe(existing.id);
            expect(result.value.publicationFormId).toBe(
                existing.publicationFormId,
            );
        });

        // The regime rides into the second resolution and into the link's own
        // routing, where the domain re-runs the choice off the concession's
        // subject and records it as nothing but the form key
        // (docs/adr/0032-zk-light-regime-social-services-notices.md).
        it("resolves the award set with the chosen regime and records it as the light-regime notice's form key", async () => {
            // Arrange
            const regime = ConcessionNoticeRegime.Light;
            const lightFormKey =
                ConcessionPublicationFormKey.TedLightRegimeAwardNotice;
            resolveFormMock
                .mockResolvedValueOnce({
                    kind: "requiresRegimeChoice",
                    candidateFormKeys: {
                        standard: [ConcessionPublicationFormKey.TedAwardNotice],
                        light: [lightFormKey],
                    },
                })
                .mockResolvedValueOnce({
                    kind: "available",
                    formKeys: [lightFormKey],
                });
            const formId = createUuid();
            createFormMock.mockResolvedValue(success({ formId }));

            // Act
            const result = await createConcessionPublication({
                concession: mixedSubjectConcession,
                regime,
            });

            // Assert
            expectSuccessResult(result);
            expect(resolveFormMock).toHaveBeenNthCalledWith(
                1,
                mixedSubjectConcession,
                ConcessionPublicationKind.AwardNotice,
            );
            expect(resolveFormMock).toHaveBeenNthCalledWith(
                2,
                mixedSubjectConcession,
                ConcessionPublicationKind.AwardNotice,
                { regime },
            );
            expect(createFormMock).toHaveBeenCalledWith({
                formKey: lightFormKey,
                seed: expect.any(Object),
            });
            const [link] = createLinkMock.mock.calls[0];
            expect(link.concessionId).toBe(mixedSubjectConcession.id);
            expect(link.formKey).toBe(lightFormKey);
            expect(link.kind).toBe(ConcessionPublicationKind.AwardNotice);
            expect(result.value.publicationFormId).toBe(formId);
        });

        it("returns the existing award link of a mixed subject without asking for the regime again", async () => {
            // Arrange
            const existing = buildConcessionPublication({
                concessionId: mixedSubjectConcession.id,
                formKey: ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
                kind: ConcessionPublicationKind.AwardNotice,
            });
            findAllByConcessionIdMock.mockResolvedValue([existing]);
            resolveFormMock.mockResolvedValue({
                kind: "requiresRegimeChoice",
                candidateFormKeys: {
                    standard: [ConcessionPublicationFormKey.TedAwardNotice],
                    light: [
                        ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
                    ],
                },
            });

            // Act
            const result = await createConcessionPublication({
                concession: mixedSubjectConcession,
            });

            // Assert
            expectSuccessResult(result);
            expect(resolveFormMock).toHaveBeenCalledTimes(1);
            expect(createFormMock).not.toHaveBeenCalled();
            expect(createLinkMock).not.toHaveBeenCalled();
            expect(result.value.concessionPublicationId).toBe(existing.id);
            expect(result.value.publicationFormId).toBe(
                existing.publicationFormId,
            );
        });
    });

    describe("failure", () => {
        it("refuses a mixed subject's award notice posted without a regime", async () => {
            // Arrange
            resolveFormMock.mockResolvedValue({
                kind: "requiresRegimeChoice",
                candidateFormKeys: {
                    standard: [ConcessionPublicationFormKey.TedAwardNotice],
                    light: [
                        ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
                    ],
                },
            });

            // Act
            const result = await createConcessionPublication({
                concession: mixedSubjectConcession,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.awardNoticeRegimeChoiceMissing,
            );
            expect(resolveFormMock).toHaveBeenCalledTimes(1);
            expect(createFormMock).not.toHaveBeenCalled();
        });

        it("refuses a regime posted for a concession whose subject admits one alone", async () => {
            // Arrange
            resolveFormMock.mockResolvedValue({
                kind: "available",
                formKeys: [firstFormKey, secondFormKey],
            });

            // Act
            const result = await createConcessionPublication({
                concession,
                regime: ConcessionNoticeRegime.Light,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.awardNoticeRegimeNotApplicable,
            );
            expect(resolveFormMock).toHaveBeenCalledTimes(1);
            expect(createFormMock).not.toHaveBeenCalled();
        });

        it("reports form not available when the availability lists no form to publish with", async () => {
            // Arrange
            resolveFormMock.mockResolvedValue({
                kind: "available",
                formKeys: [],
            });

            // Act
            const result = await createConcessionPublication({ concession });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.publicationForms.errors.formNotAvailable,
            );
            expect(createLinkMock).not.toHaveBeenCalled();
        });

        it("rejects an amendment, which cannot hold an award notice", async () => {
            // Arrange
            const amendment = buildConcession({
                amendmentOfConcessionId: createUuid(),
            });

            // Act
            const result = await createConcessionPublication({
                concession: amendment,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.amendmentCannotHaveAwardNotice,
            );
            expect(resolveFormMock).not.toHaveBeenCalled();
        });

        // A concession migrated open without an award notice was published only
        // in TED by the previous registry; the notice that opens a concession is
        // minted on a draft alone.
        it("refuses a concession that is no longer a draft", async () => {
            // Arrange
            const openedConcession = buildConcession({
                status: ConcessionStatus.Open,
                isMigrated: true,
                isAboveEuropeanThreshold: true,
            });

            // Act
            const result = await createConcessionPublication({
                concession: openedConcession,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notInDraftStatus,
            );
            expect(resolveFormMock).not.toHaveBeenCalled();
            expect(createFormMock).not.toHaveBeenCalled();
        });

        it("reports the unresolved routing with its own keyword", async () => {
            // Arrange
            const unresolvedKeyword = "concessions.routing.unresolved";
            resolveFormMock.mockResolvedValue({
                kind: "unresolved",
                messageKeyword: unresolvedKeyword,
            });

            // Act
            const result = await createConcessionPublication({ concession });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(unresolvedKeyword);
            expect(createFormMock).not.toHaveBeenCalled();
        });

        it("reports the form as not available while the routing still needs a ground choice", async () => {
            // Arrange
            resolveFormMock.mockResolvedValue({
                kind: "requiresGroundChoice",
                candidateFormKeys: {},
            });

            // Act
            const result = await createConcessionPublication({ concession });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.publicationForms.errors.formNotAvailable,
            );
            expect(createFormMock).not.toHaveBeenCalled();
        });

        it("returns the form creation failure without linking the form", async () => {
            // Arrange
            resolveFormMock.mockResolvedValue({
                kind: "available",
                formKeys: [firstFormKey],
            });
            const creationFailure = failure({
                kind: failureKind.state,
                messageKeyword: "publicationForm.create.blocked",
            });
            createFormMock.mockResolvedValue(creationFailure);

            // Act
            const result = await createConcessionPublication({ concession });

            // Assert
            expect(result).toBe(creationFailure);
            expect(createLinkMock).not.toHaveBeenCalled();
        });

        it("rejects a concession whose locked row is missing without creating a form", async () => {
            // Arrange
            resolveFormMock.mockResolvedValue({
                kind: "available",
                formKeys: [firstFormKey, secondFormKey],
            });
            findByIdForUpdateMock.mockResolvedValue(null);

            // Act
            const result = await createConcessionPublication({ concession });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notFound,
            );
            expect(findByIdForUpdateMock).toHaveBeenCalledWith(concession.id);
            expect(createFormMock).not.toHaveBeenCalled();
            expect(createLinkMock).not.toHaveBeenCalled();
        });

        it("refuses the link when the locked concession's subject no longer routes to the pre-read form", async () => {
            // Arrange
            const procedureId = createUuid();
            const preReadConcession = buildConcession({
                procedureId,
                isAboveEuropeanThreshold: true,
                servicesSubTypes: [ConcessionServicesSubType.SocialAnnex3],
            });
            const lockedConcession = buildConcession({
                id: preReadConcession.id,
                procedureId,
                isAboveEuropeanThreshold: true,
                servicesSubTypes: [ConcessionServicesSubType.Business],
            });
            const lightFormKey =
                ConcessionPublicationFormKey.TedLightRegimeAwardNotice;
            resolveFormMock.mockResolvedValue({
                kind: "available",
                formKeys: [lightFormKey],
            });
            findByIdForUpdateMock.mockResolvedValue(lockedConcession);

            // Act
            const result = await createConcessionPublication({
                concession: preReadConcession,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["formKey"]],
            });
            expect(findByIdForUpdateMock).toHaveBeenCalledWith(
                preReadConcession.id,
            );
            expect(createFormMock).toHaveBeenCalledWith({
                formKey: lightFormKey,
                seed: expect.any(Object),
            });
            expect(createLinkMock).not.toHaveBeenCalled();
            expect(syncBoundValuesMock).not.toHaveBeenCalled();
        });

        it("returns the link validation failure when the created form id is malformed", async () => {
            // Arrange
            resolveFormMock.mockResolvedValue({
                kind: "available",
                formKeys: [firstFormKey],
            });
            createFormMock.mockResolvedValue(success({ formId: "not-a-uuid" }));

            // Act
            const result = await createConcessionPublication({ concession });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(createLinkMock).not.toHaveBeenCalled();
            expect(syncBoundValuesMock).not.toHaveBeenCalled();
        });
    });
});
