import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { ConcessionModificationGround } from "@/building-blocks/domain/concession-modification-ground";
import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { ConcessionStatus } from "../../../concession/domain/concession-status";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";
import {
    buildConcedentProfile,
    buildConcession,
    buildConcessionPublication,
} from "./concession-publication-fixtures";

const {
    writeLogMock,
    prepareCurrentUserOperationLogMock,
    findAllByConcessionIdMock,
    findLatestPublishedPublicationMock,
    findConcessionForUpdateMock,
    createFormMock,
    createCorrigendumFormMock,
    prepareCorrigendumFormMock,
    supportsCorrigendumMock,
    syncConcedentOrganizationMock,
    syncBoundValuesMock,
    getFirstSectionIdMock,
    findFormMock,
    resolveFormMock,
    getConcedentPublicationProfileMock,
    preloadResolverMock,
    resolveChangedNoticeVersionIdentifierMock,
    getMigratedFormReferenceMock,
    createLinkMock,
} = vi.hoisted(() => ({
    writeLogMock: vi.fn(),
    prepareCurrentUserOperationLogMock: vi.fn(),
    findAllByConcessionIdMock: vi.fn(),
    findLatestPublishedPublicationMock: vi.fn(),
    findConcessionForUpdateMock: vi.fn(),
    createFormMock: vi.fn(),
    createCorrigendumFormMock: vi.fn(),
    prepareCorrigendumFormMock: vi.fn(),
    supportsCorrigendumMock: vi.fn(),
    syncConcedentOrganizationMock: vi.fn(),
    syncBoundValuesMock: vi.fn(),
    getFirstSectionIdMock: vi.fn(),
    findFormMock: vi.fn(),
    resolveFormMock: vi.fn(),
    getConcedentPublicationProfileMock: vi.fn(),
    preloadResolverMock: vi.fn(),
    resolveChangedNoticeVersionIdentifierMock: vi.fn(),
    getMigratedFormReferenceMock: vi.fn(),
    createLinkMock: vi.fn(),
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
    publicationFormReadOnlyRepository: { findById: findFormMock },
    publicationFormService: {
        createForm: createFormMock,
        createCorrigendumForm: createCorrigendumFormMock,
        prepareCorrigendumForm: prepareCorrigendumFormMock,
        supportsCorrigendum: supportsCorrigendumMock,
        syncConcedentOrganization: syncConcedentOrganizationMock,
        syncBoundValues: syncBoundValuesMock,
        getFirstSectionId: getFirstSectionIdMock,
        getMigratedFormReference: getMigratedFormReferenceMock,
    },
}));

vi.mock("@/modules/core/contract", () => ({
    getConcedentPublicationProfile: getConcedentPublicationProfileMock,
}));

vi.mock(
    "@/modules/concessions/features/concession/infrastructure/concession-repository",
    () => ({
        concessionRepository: {
            findByIdForUpdate: findConcessionForUpdateMock,
        },
    }),
);

vi.mock(
    "../../infrastructure/concession-publication-read-only-repository",
    () => ({
        concessionPublicationReadOnlyRepository: {
            findAllByConcessionId: findAllByConcessionIdMock,
            findLatestPublishedPublication: findLatestPublishedPublicationMock,
        },
    }),
);

vi.mock("../../infrastructure/concession-publication-repository", () => ({
    concessionPublicationRepository: { create: createLinkMock },
}));

vi.mock("../../application/concession-binding-resolver", () => ({
    preloadConcessionBindingResolver: preloadResolverMock,
}));

vi.mock("../../application/resolve-changed-notice-version-identifier", () => ({
    resolveChangedNoticeVersionIdentifier:
        resolveChangedNoticeVersionIdentifierMock,
}));

vi.mock(
    "../../application/resolve-concession-publication-form/resolve-concession-publication-form",
    () => ({
        resolveConcessionPublicationForm: resolveFormMock,
    }),
);

const { createConcessionAmendmentNotice } = await import(
    "../../application/create-concession-amendment-notice/create-concession-amendment-notice"
);

const originalConcessionId = createUuid();
const amendmentId = createUuid();
const boundResolver = { resolve: vi.fn() };
const belowThresholdFormKey =
    ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot;
const amendmentFormKey =
    ConcessionPublicationFormKey.BgConcessionAmendmentNotice;
const tedAmendmentFormKey = ConcessionPublicationFormKey.TedAmendmentNotice;
const tedLightRegimeAwardFormKey =
    ConcessionPublicationFormKey.TedLightRegimeAwardNotice;
// The TED notices whose answers the modification notice carries over: the
// award notice of either regime and an earlier modification notice.
const tedNoticeFormKeys = [
    ConcessionPublicationFormKey.TedAwardNotice,
    tedLightRegimeAwardFormKey,
    tedAmendmentFormKey,
];

function amendment(overrides: Parameters<typeof buildConcession>[0] = {}) {
    return buildConcession({
        id: amendmentId,
        status: ConcessionStatus.Draft,
        isAboveEuropeanThreshold: false,
        amendmentOfConcessionId: originalConcessionId,
        ...overrides,
    });
}

function existingNotice(formKey: ConcessionPublicationFormKey) {
    return buildConcessionPublication({
        concessionId: amendmentId,
        formKey,
        kind: ConcessionPublicationKind.AmendmentNotice,
    });
}

function publishedLink(formKey: ConcessionPublicationFormKey) {
    return {
        id: createUuid(),
        publicationFormId: createUuid(),
        formKey,
    };
}

const concedentProfile = buildConcedentProfile();

beforeEach(() => {
    vi.clearAllMocks();
    prepareCurrentUserOperationLogMock.mockResolvedValue(writeLogMock);
    findAllByConcessionIdMock.mockResolvedValue([]);
    findLatestPublishedPublicationMock.mockResolvedValue(null);
    getConcedentPublicationProfileMock.mockResolvedValue(null);
    preloadResolverMock.mockResolvedValue(boundResolver);
    findConcessionForUpdateMock.mockResolvedValue(amendment());
    createFormMock.mockResolvedValue(success({ formId: createUuid() }));
    createLinkMock.mockResolvedValue(undefined);
    syncBoundValuesMock.mockResolvedValue(success());
    getFirstSectionIdMock.mockResolvedValue(null);
    resolveChangedNoticeVersionIdentifierMock.mockResolvedValue(null);
    getMigratedFormReferenceMock.mockResolvedValue(null);
});

describe("createConcessionAmendmentNotice", () => {
    describe("success", () => {
        it("creates the amendment notice form, links it and logs it against the original concession", async () => {
            // Arrange
            const concession = amendment();
            resolveFormMock.mockResolvedValue({
                kind: "available",
                formKeys: [amendmentFormKey],
            });
            const formId = createUuid();
            createFormMock.mockResolvedValue(success({ formId }));

            // Act
            const result = await createConcessionAmendmentNotice({
                concession,
            });

            // Assert
            expectSuccessResult(result);
            expect(createFormMock).toHaveBeenCalledWith({
                formKey: amendmentFormKey,
                seed: {},
            });
            const [link] = createLinkMock.mock.calls[0];
            expect(link.concessionId).toBe(amendmentId);
            expect(link.publicationFormId).toBe(formId);
            expect(link.formKey).toBe(amendmentFormKey);
            expect(link.kind).toBe(ConcessionPublicationKind.AmendmentNotice);
            expect(syncBoundValuesMock).toHaveBeenCalledWith(
                formId,
                boundResolver,
            );
            expect(writeLogMock).toHaveBeenCalledWith({
                concessionId: originalConcessionId,
                amendmentId,
                concessionPublicationId: link.id,
                formKey: amendmentFormKey,
                modificationGround: null,
            });
            expect(result.value).toEqual({
                concessionPublicationId: link.id,
                publicationFormId: formId,
                firstSectionId: null,
            });
        });

        it("returns the existing notice without creating forms when the availability lists no form", async () => {
            // Arrange
            const notice = existingNotice(amendmentFormKey);
            findAllByConcessionIdMock.mockResolvedValue([notice]);
            resolveFormMock.mockResolvedValue({
                kind: "available",
                formKeys: [],
            });

            // Act
            const result = await createConcessionAmendmentNotice({
                concession: amendment(),
            });

            // Assert
            expectSuccessResult(result);
            expect(createFormMock).not.toHaveBeenCalled();
            expect(result.value.concessionPublicationId).toBe(notice.id);
            expect(result.value.publicationFormId).toBe(
                notice.publicationFormId,
            );
        });

        it("does not create a form that a concurrent request already created", async () => {
            // Arrange
            const concurrent = existingNotice(amendmentFormKey);
            findAllByConcessionIdMock
                .mockResolvedValueOnce([])
                .mockResolvedValueOnce([concurrent]);
            resolveFormMock.mockResolvedValue({
                kind: "available",
                formKeys: [amendmentFormKey],
            });

            // Act
            const result = await createConcessionAmendmentNotice({
                concession: amendment(),
            });

            // Assert
            expectSuccessResult(result);
            expect(createFormMock).not.toHaveBeenCalled();
            expect(createLinkMock).not.toHaveBeenCalled();
            expect(result.value.concessionPublicationId).toBe(concurrent.id);
        });

        it("reuses the latest TED notice as the previous publication and its answers for an Annex 4 exception", async () => {
            // Arrange
            const concession = amendment({
                origin: ConcessionOrigin.Annex4Exception,
                isAboveEuropeanThreshold: true,
            });
            const tedLink = publishedLink(tedAmendmentFormKey);
            const tedAnswers = { values: { "field-1": "value" } };
            findLatestPublishedPublicationMock.mockImplementation(
                async (_concessionId: string, formKeys?: string[]) =>
                    formKeys?.includes(tedAmendmentFormKey) ? tedLink : null,
            );
            findFormMock.mockResolvedValue({ answers: tedAnswers });
            resolveChangedNoticeVersionIdentifierMock.mockResolvedValue("v2");
            resolveFormMock
                .mockResolvedValueOnce({
                    kind: "requiresGroundChoice",
                    candidateFormKeys: {},
                })
                .mockResolvedValueOnce({
                    kind: "available",
                    formKeys: [tedAmendmentFormKey],
                });

            // Act
            const result = await createConcessionAmendmentNotice({
                concession,
                modificationGround:
                    ConcessionModificationGround.UnforeseenCircumstances,
            });

            // Assert
            expectSuccessResult(result);
            expect(resolveFormMock).toHaveBeenNthCalledWith(
                2,
                concession,
                ConcessionPublicationKind.AmendmentNotice,
                {
                    modificationGround:
                        ConcessionModificationGround.UnforeseenCircumstances,
                },
            );
            expect(findLatestPublishedPublicationMock).toHaveBeenCalledWith(
                originalConcessionId,
                tedNoticeFormKeys,
            );
            expect(findFormMock).toHaveBeenCalledWith(
                tedLink.publicationFormId,
            );
            expect(createFormMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    formKey: tedAmendmentFormKey,
                    previousNoticeAnswers: tedAnswers,
                }),
            );
            const [link] = createLinkMock.mock.calls[0];
            expect(link.correctsPublicationId).toBe(tedLink.id);
        });

        // Subtypes 32 and 35 share every node subtype 40 reuses, so a
        // light-regime award notice is carried over exactly as a standard one
        // (docs/adr/0032-zk-light-regime-social-services-notices.md).
        it("restates a published light-regime award notice in the TED modification notice that follows it", async () => {
            // Arrange
            const concession = amendment({ isAboveEuropeanThreshold: true });
            const lightRegimeLink = publishedLink(tedLightRegimeAwardFormKey);
            const lightRegimeAnswers = { values: { "BT-701-notice": "35" } };
            findLatestPublishedPublicationMock.mockImplementation(
                async (_concessionId: string, formKeys?: string[]) =>
                    formKeys === undefined ||
                    formKeys.includes(tedLightRegimeAwardFormKey)
                        ? lightRegimeLink
                        : null,
            );
            findFormMock.mockResolvedValue({ answers: lightRegimeAnswers });
            resolveChangedNoticeVersionIdentifierMock.mockResolvedValue("v2");
            resolveFormMock
                .mockResolvedValueOnce({
                    kind: "requiresGroundChoice",
                    candidateFormKeys: {},
                })
                .mockResolvedValueOnce({
                    kind: "available",
                    formKeys: [tedAmendmentFormKey],
                });

            // Act
            const result = await createConcessionAmendmentNotice({
                concession,
                modificationGround:
                    ConcessionModificationGround.AdditionalWorksServices,
            });

            // Assert
            expectSuccessResult(result);
            expect(findLatestPublishedPublicationMock).toHaveBeenCalledWith(
                originalConcessionId,
                tedNoticeFormKeys,
            );
            expect(findFormMock).toHaveBeenCalledWith(
                lightRegimeLink.publicationFormId,
            );
            expect(createFormMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    formKey: tedAmendmentFormKey,
                    previousNoticeAnswers: lightRegimeAnswers,
                }),
            );
            const [link] = createLinkMock.mock.calls[0];
            expect(link.correctsPublicationId).toBe(lightRegimeLink.id);
        });

        it("refers the first TED amendment notice of a migrated concession with no published notice to its legacy OJ S number", async () => {
            // Arrange
            const legacyOjsNumber = "2025/S 123-456789";
            const legacyTedPublicationNumber = "456789-2025";
            const concession = amendment({
                isMigrated: true,
                isAboveEuropeanThreshold: true,
                legacyOjsNumber,
            });
            resolveFormMock
                .mockResolvedValueOnce({
                    kind: "requiresGroundChoice",
                    candidateFormKeys: {},
                })
                .mockResolvedValueOnce({
                    kind: "available",
                    formKeys: [tedAmendmentFormKey],
                });

            // Act
            const result = await createConcessionAmendmentNotice({
                concession,
                modificationGround:
                    ConcessionModificationGround.UnforeseenCircumstances,
            });

            // Assert
            expectSuccessResult(result);
            expect(
                resolveChangedNoticeVersionIdentifierMock,
            ).not.toHaveBeenCalled();
            expect(createFormMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    formKey: tedAmendmentFormKey,
                    seed: expect.objectContaining({
                        previousNoticeVersionIdentifier:
                            legacyTedPublicationNumber,
                    }),
                }),
            );
            const [link] = createLinkMock.mock.calls[0];
            expect(link.correctsPublicationId).toBeNull();
        });

        it("seeds no changed-notice reference when the legacy OJ S number is not a TED notice reference", async () => {
            // Arrange
            const concession = amendment({
                isMigrated: true,
                isAboveEuropeanThreshold: true,
                legacyOjsNumber: "eNotices 2025-123456",
            });
            resolveFormMock
                .mockResolvedValueOnce({
                    kind: "requiresGroundChoice",
                    candidateFormKeys: {},
                })
                .mockResolvedValueOnce({
                    kind: "available",
                    formKeys: [tedAmendmentFormKey],
                });

            // Act
            const result = await createConcessionAmendmentNotice({
                concession,
                modificationGround:
                    ConcessionModificationGround.UnforeseenCircumstances,
            });

            // Assert
            expectSuccessResult(result);
            const [createFormInput] = createFormMock.mock.calls[0];
            expect(createFormInput.formKey).toBe(tedAmendmentFormKey);
            expect(createFormInput.seed).not.toHaveProperty(
                "previousNoticeVersionIdentifier",
            );
        });

        it("creates the corrigendum form from the prepared notice and syncs the concedent organization onto it", async () => {
            // Arrange
            const previous = publishedLink(belowThresholdFormKey);
            resolveFormMock.mockResolvedValue({
                kind: "available",
                formKeys: [belowThresholdFormKey],
            });
            findLatestPublishedPublicationMock.mockResolvedValue(previous);
            supportsCorrigendumMock.mockReturnValue(true);
            resolveChangedNoticeVersionIdentifierMock.mockResolvedValue("v3");
            const preparedCorrigendum = {
                changedNoticeVersionIdentifier: "v3",
            };
            prepareCorrigendumFormMock.mockResolvedValue(
                success(preparedCorrigendum),
            );
            const formId = createUuid();
            createCorrigendumFormMock.mockResolvedValue(success({ formId }));
            getConcedentPublicationProfileMock.mockResolvedValue(
                concedentProfile,
            );
            syncConcedentOrganizationMock.mockResolvedValue(success());

            // Act
            const result = await createConcessionAmendmentNotice({
                concession: amendment({
                    origin: ConcessionOrigin.Annex4Exception,
                    isAboveEuropeanThreshold: false,
                }),
            });

            // Assert
            expectSuccessResult(result);
            expect(prepareCorrigendumFormMock).toHaveBeenCalledWith({
                previousPublicationFormId: previous.publicationFormId,
                corrigendum: { changedNoticeVersionIdentifier: "v3" },
            });
            expect(createCorrigendumFormMock).toHaveBeenCalledWith(
                preparedCorrigendum,
            );
            expect(createFormMock).not.toHaveBeenCalled();
            expect(syncConcedentOrganizationMock).toHaveBeenCalledWith(
                formId,
                expect.objectContaining({
                    name: concedentProfile.organizationName,
                }),
            );
            const [link] = createLinkMock.mock.calls[0];
            expect(link.correctsPublicationId).toBe(previous.id);
            expect(result.value.publicationFormId).toBe(formId);
        });

        it("refers the corrigendum of a migrated Формуляр without a version identity to the migrated form", async () => {
            // Arrange
            const previous = publishedLink(belowThresholdFormKey);
            resolveFormMock.mockResolvedValue({
                kind: "available",
                formKeys: [belowThresholdFormKey],
            });
            findLatestPublishedPublicationMock.mockResolvedValue(previous);
            supportsCorrigendumMock.mockReturnValue(true);
            resolveChangedNoticeVersionIdentifierMock.mockResolvedValue(null);
            getMigratedFormReferenceMock.mockResolvedValue(
                previous.publicationFormId,
            );
            prepareCorrigendumFormMock.mockResolvedValue(
                success({
                    changedNoticeVersionIdentifier: previous.publicationFormId,
                }),
            );
            createCorrigendumFormMock.mockResolvedValue(
                success({ formId: createUuid() }),
            );

            // Act
            const result = await createConcessionAmendmentNotice({
                concession: amendment({
                    origin: ConcessionOrigin.Annex4Exception,
                    isAboveEuropeanThreshold: false,
                }),
            });

            // Assert
            expectSuccessResult(result);
            expect(getMigratedFormReferenceMock).toHaveBeenCalledWith(
                previous.publicationFormId,
            );
            expect(prepareCorrigendumFormMock).toHaveBeenCalledWith({
                previousPublicationFormId: previous.publicationFormId,
                corrigendum: {
                    changedNoticeVersionIdentifier: previous.publicationFormId,
                },
            });
            const [link] = createLinkMock.mock.calls[0];
            expect(link.correctsPublicationId).toBe(previous.id);
        });
    });

    describe("failure", () => {
        it("rejects a concession that is not an amendment", async () => {
            // Arrange
            const original = buildConcession({ amendmentOfConcessionId: null });

            // Act
            const result = await createConcessionAmendmentNotice({
                concession: original,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notAnAmendment,
            );
            expect(resolveFormMock).not.toHaveBeenCalled();
        });

        it("returns the unresolved routing keyword when the ground availability cannot be resolved", async () => {
            // Arrange
            const unresolvedKeyword = "concessions.routing.unresolved";
            resolveFormMock.mockResolvedValue({
                kind: "unresolved",
                messageKeyword: unresolvedKeyword,
            });

            // Act
            const result = await createConcessionAmendmentNotice({
                concession: amendment(),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(unresolvedKeyword);
            expect(createFormMock).not.toHaveBeenCalled();
        });

        it("reports the form as not available when the chosen ground leaves no available form", async () => {
            // Arrange
            resolveFormMock
                .mockResolvedValueOnce({
                    kind: "requiresGroundChoice",
                    candidateFormKeys: {},
                })
                .mockResolvedValueOnce({
                    kind: "notImplemented",
                    formKey: tedAmendmentFormKey,
                    formKeys: [],
                });

            // Act
            const result = await createConcessionAmendmentNotice({
                concession: amendment(),
                modificationGround: ConcessionModificationGround.NonSubstantial,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.publicationForms.errors.formNotAvailable,
            );
            expect(createFormMock).not.toHaveBeenCalled();
        });

        it("reports not found when the amendment is gone by the time its lock is taken", async () => {
            // Arrange
            resolveFormMock.mockResolvedValue({
                kind: "available",
                formKeys: [amendmentFormKey],
            });
            findConcessionForUpdateMock.mockResolvedValue(null);

            // Act
            const result = await createConcessionAmendmentNotice({
                concession: amendment(),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notFound,
            );
            expect(createFormMock).not.toHaveBeenCalled();
        });

        it("reports form not available when there is neither a notice nor a form to publish with", async () => {
            // Arrange
            resolveFormMock.mockResolvedValue({
                kind: "available",
                formKeys: [],
            });

            // Act
            const result = await createConcessionAmendmentNotice({
                concession: amendment(),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.publicationForms.errors.formNotAvailable,
            );
            expect(createLinkMock).not.toHaveBeenCalled();
        });

        it("returns the form creation failure without linking the form", async () => {
            // Arrange
            resolveFormMock.mockResolvedValue({
                kind: "available",
                formKeys: [amendmentFormKey],
            });
            const creationFailure = failure({
                kind: failureKind.state,
                messageKeyword: "publicationForm.create.blocked",
            });
            createFormMock.mockResolvedValue(creationFailure);

            // Act
            const result = await createConcessionAmendmentNotice({
                concession: amendment(),
            });

            // Assert
            expect(result).toBe(creationFailure);
            expect(createLinkMock).not.toHaveBeenCalled();
        });

        it("returns the link validation failure when the created form id is malformed", async () => {
            // Arrange
            resolveFormMock.mockResolvedValue({
                kind: "available",
                formKeys: [amendmentFormKey],
            });
            createFormMock.mockResolvedValue(success({ formId: "not-a-uuid" }));

            // Act
            const result = await createConcessionAmendmentNotice({
                concession: amendment(),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(createLinkMock).not.toHaveBeenCalled();
            expect(syncBoundValuesMock).not.toHaveBeenCalled();
        });

        it("rejects a corrigendum whose notice's form does not support one", async () => {
            // Arrange
            resolveFormMock.mockResolvedValue({
                kind: "available",
                formKeys: [belowThresholdFormKey],
            });
            findLatestPublishedPublicationMock.mockResolvedValue(
                publishedLink(belowThresholdFormKey),
            );
            supportsCorrigendumMock.mockReturnValue(false);

            // Act
            const result = await createConcessionAmendmentNotice({
                concession: amendment({
                    origin: ConcessionOrigin.Annex4Exception,
                    isAboveEuropeanThreshold: false,
                }),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.corrigendumNotSupportedForNotice,
            );
            expect(prepareCorrigendumFormMock).not.toHaveBeenCalled();
        });

        it("rejects a corrigendum when the previous notice was not migrated and has no version identity", async () => {
            // Arrange
            resolveFormMock.mockResolvedValue({
                kind: "available",
                formKeys: [belowThresholdFormKey],
            });
            findLatestPublishedPublicationMock.mockResolvedValue(
                publishedLink(belowThresholdFormKey),
            );
            supportsCorrigendumMock.mockReturnValue(true);
            resolveChangedNoticeVersionIdentifierMock.mockResolvedValue(null);

            // Act
            const result = await createConcessionAmendmentNotice({
                concession: amendment({
                    origin: ConcessionOrigin.Annex4Exception,
                    isAboveEuropeanThreshold: false,
                }),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.corrigendumRequiresNoticeIdentity,
            );
            expect(prepareCorrigendumFormMock).not.toHaveBeenCalled();
        });

        it("returns the corrigendum preparation failure without creating the form", async () => {
            // Arrange
            resolveFormMock.mockResolvedValue({
                kind: "available",
                formKeys: [belowThresholdFormKey],
            });
            findLatestPublishedPublicationMock.mockResolvedValue(
                publishedLink(belowThresholdFormKey),
            );
            supportsCorrigendumMock.mockReturnValue(true);
            resolveChangedNoticeVersionIdentifierMock.mockResolvedValue("v3");
            const preparationFailure = failure({
                kind: failureKind.state,
                messageKeyword: "corrigendum.prepare.blocked",
            });
            prepareCorrigendumFormMock.mockResolvedValue(preparationFailure);

            // Act
            const result = await createConcessionAmendmentNotice({
                concession: amendment({
                    origin: ConcessionOrigin.Annex4Exception,
                    isAboveEuropeanThreshold: false,
                }),
            });

            // Assert
            expect(result).toBe(preparationFailure);
            expect(createCorrigendumFormMock).not.toHaveBeenCalled();
            expect(createLinkMock).not.toHaveBeenCalled();
        });

        it("returns the concedent sync failure of a corrigendum without linking it", async () => {
            // Arrange
            resolveFormMock.mockResolvedValue({
                kind: "available",
                formKeys: [belowThresholdFormKey],
            });
            findLatestPublishedPublicationMock.mockResolvedValue(
                publishedLink(belowThresholdFormKey),
            );
            supportsCorrigendumMock.mockReturnValue(true);
            resolveChangedNoticeVersionIdentifierMock.mockResolvedValue("v3");
            prepareCorrigendumFormMock.mockResolvedValue(
                success({ changedNoticeVersionIdentifier: "v3" }),
            );
            createCorrigendumFormMock.mockResolvedValue(
                success({ formId: createUuid() }),
            );
            getConcedentPublicationProfileMock.mockResolvedValue(
                concedentProfile,
            );
            const syncFailure = failure({
                kind: failureKind.state,
                messageKeyword: "concedent.sync.blocked",
            });
            syncConcedentOrganizationMock.mockResolvedValue(syncFailure);

            // Act
            const result = await createConcessionAmendmentNotice({
                concession: amendment({
                    origin: ConcessionOrigin.Annex4Exception,
                    isAboveEuropeanThreshold: false,
                }),
            });

            // Assert
            expect(result).toBe(syncFailure);
            expect(syncBoundValuesMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });
});
