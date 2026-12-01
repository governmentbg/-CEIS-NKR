import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { TedPublicationFormKey } from "@/building-blocks/publication-forms-shared/domain";
import type { ConcedentPublicationProfile } from "@/modules/core/contract";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import type { Procedure } from "../../../procedure";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";

const {
    findCorrigendumMock,
    findLatestPublishedMock,
    getConcedentProfileMock,
    createLinkMock,
    supportsCorrigendumMock,
    prepareCorrigendumMock,
    prepareWithoutPredecessorMock,
    createCorrigendumFormMock,
    syncConcedentMock,
    syncBoundValuesMock,
    getFirstSectionIdMock,
    resolveChangedNoticeMock,
    getMigratedFormReferenceMock,
    procedureBindingResolverMock,
} = vi.hoisted(() => ({
    findCorrigendumMock: vi.fn(),
    findLatestPublishedMock: vi.fn(),
    getConcedentProfileMock: vi.fn(),
    createLinkMock: vi.fn(),
    supportsCorrigendumMock: vi.fn(),
    prepareCorrigendumMock: vi.fn(),
    prepareWithoutPredecessorMock: vi.fn(),
    createCorrigendumFormMock: vi.fn(),
    syncConcedentMock: vi.fn(),
    syncBoundValuesMock: vi.fn(),
    getFirstSectionIdMock: vi.fn(),
    resolveChangedNoticeMock: vi.fn(),
    getMigratedFormReferenceMock: vi.fn(),
    procedureBindingResolverMock: vi.fn(),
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
            findCorrigendumByProcedureId: findCorrigendumMock,
            findLatestPublishedPublication: findLatestPublishedMock,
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
            supportsCorrigendum: supportsCorrigendumMock,
            prepareCorrigendumForm: prepareCorrigendumMock,
            prepareCorrigendumFormWithoutPredecessor:
                prepareWithoutPredecessorMock,
            createCorrigendumForm: createCorrigendumFormMock,
            syncConcedentOrganization: syncConcedentMock,
            syncBoundValues: syncBoundValuesMock,
            getFirstSectionId: getFirstSectionIdMock,
            getMigratedFormReference: getMigratedFormReferenceMock,
        },
    }),
);
vi.mock(
    "../../application/create-procedure-corrigendum/resolve-changed-notice-version-identifier",
    () => ({ resolveChangedNoticeVersionIdentifier: resolveChangedNoticeMock }),
);
vi.mock("../../application/procedure-binding-resolver", () => ({
    createProcedureBindingResolver: procedureBindingResolverMock,
}));

const { createProcedureCorrigendum } = await import(
    "../../application/create-procedure-corrigendum/create-procedure-corrigendum"
);

const procedureId = createUuid();
const concedentOrganizationId = createUuid();
const originalProcedureId = createUuid();
const publishedPublicationId = createUuid();
const publishedFormId = createUuid();
const corrigendumFormId = createUuid();
const bindingResolver = { resolve: async () => ({}) };
const concedentProfile: ConcedentPublicationProfile = {
    organizationName: "Municipality of Burgas",
    concedentType: ConcedentType.Municipal,
    settlementName: null,
    nutsCode: null,
    postCode: null,
    streetAddress: null,
    email: null,
    websiteUrl: null,
    phoneNumber: null,
    faxNumber: null,
    serviceContact: {
        serviceName: null,
        settlementId: null,
        nutsCode: null,
        postCode: null,
        streetAddress: null,
        email: null,
        websiteUrl: null,
        phoneNumber: null,
        faxNumber: null,
    },
};

function amendment(): Procedure {
    return {
        id: procedureId,
        concedentOrganizationId,
        isAmendment: true,
        publicationOwningProcedureId: originalProcedureId,
    } as unknown as Procedure;
}

const legacyOjsNumber = "2025/S 123-456789";
const legacyTedPublicationNumber = "456789-2025";
// The legacy registry published no light-regime notice, so a migrated
// procedure's first corrigendum keeps the standard-regime notice type.
const tedNoticeFormKey = TedPublicationFormKey.ConcessionNotice;

function migratedAboveThresholdAmendment(
    overrides: { legacyOjsNumber?: string | null } = {},
): Procedure {
    return {
        ...amendment(),
        isMigrated: true,
        isAboveEuropeanThreshold: true,
        legacyOjsNumber:
            overrides.legacyOjsNumber === undefined
                ? legacyOjsNumber
                : overrides.legacyOjsNumber,
    } as unknown as Procedure;
}

function publishedNotice(overrides: { id?: string } = {}) {
    return {
        id: overrides.id ?? publishedPublicationId,
        publicationFormId: publishedFormId,
        formKey: "ted:cn-19",
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    findCorrigendumMock.mockResolvedValue(null);
    findLatestPublishedMock.mockResolvedValue(publishedNotice());
    getConcedentProfileMock.mockResolvedValue(null);
    supportsCorrigendumMock.mockReturnValue(true);
    resolveChangedNoticeMock.mockResolvedValue("notice-1-01");
    getMigratedFormReferenceMock.mockResolvedValue(null);
    prepareCorrigendumMock.mockResolvedValue(
        success({
            formKey: "ted:cn-19",
            initialAnswers: { values: {}, repeatableInstances: {} },
            correctedNoticeVersionIdentifier: "notice-1-01",
        }),
    );
    createCorrigendumFormMock.mockResolvedValue(
        success({ formId: corrigendumFormId, formKey: "ted:cn-19" }),
    );
    syncConcedentMock.mockResolvedValue(success());
    getFirstSectionIdMock.mockResolvedValue("section-1");
    procedureBindingResolverMock.mockReturnValue(bindingResolver);
});

describe("createProcedureCorrigendum", () => {
    describe("failure", () => {
        it("refuses a procedure that is not an amendment", async () => {
            // Arrange
            const notAmendment = {
                ...amendment(),
                isAmendment: false,
            } as Procedure;

            // Act
            const result = await createProcedureCorrigendum({
                procedure: notAmendment,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notAnAmendment,
            );
            expect(prepareCorrigendumMock).not.toHaveBeenCalled();
        });

        it("reports an amendment whose original has no published notice to correct", async () => {
            // Arrange
            findLatestPublishedMock.mockResolvedValue(null);

            // Act
            const result = await createProcedureCorrigendum({
                procedure: amendment(),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.corrigendumRequiresPublishedNotice,
            );
            expect(prepareCorrigendumMock).not.toHaveBeenCalled();
        });

        it("reports an above-threshold migrated procedure with neither a published notice nor a legacy OJ S number", async () => {
            // Arrange
            findLatestPublishedMock.mockResolvedValue(null);

            // Act
            const result = await createProcedureCorrigendum({
                procedure: migratedAboveThresholdAmendment({
                    legacyOjsNumber: null,
                }),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.corrigendumRequiresPublishedNotice,
            );
            expect(prepareWithoutPredecessorMock).not.toHaveBeenCalled();
        });

        it("reports an above-threshold migrated procedure whose legacy OJ S number is not a TED notice reference", async () => {
            // Arrange
            findLatestPublishedMock.mockResolvedValue(null);

            // Act
            const result = await createProcedureCorrigendum({
                procedure: migratedAboveThresholdAmendment({
                    legacyOjsNumber: "eNotices 2025-123456",
                }),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.corrigendumRequiresPublishedNotice,
            );
            expect(prepareWithoutPredecessorMock).not.toHaveBeenCalled();
        });

        it("reports a published notice whose form does not support corrigenda", async () => {
            // Arrange
            supportsCorrigendumMock.mockReturnValue(false);

            // Act
            const result = await createProcedureCorrigendum({
                procedure: amendment(),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.corrigendumNotSupportedForNotice,
            );
            expect(prepareCorrigendumMock).not.toHaveBeenCalled();
        });

        it("reports a published notice that was not migrated and has no resolvable version identity", async () => {
            // Arrange
            resolveChangedNoticeMock.mockResolvedValue(null);
            getMigratedFormReferenceMock.mockResolvedValue(null);

            // Act
            const result = await createProcedureCorrigendum({
                procedure: amendment(),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.corrigendumRequiresNoticeIdentity,
            );
            expect(prepareCorrigendumMock).not.toHaveBeenCalled();
        });

        it("returns the preparation failure without creating a form", async () => {
            // Arrange
            const preparationFailure = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.notFound,
            });
            prepareCorrigendumMock.mockResolvedValue(preparationFailure);

            // Act
            const result = await createProcedureCorrigendum({
                procedure: amendment(),
            });

            // Assert
            expect(result).toBe(preparationFailure);
            expect(createCorrigendumFormMock).not.toHaveBeenCalled();
        });

        it("returns the link failure without syncing when the link cannot be recorded", async () => {
            // Arrange
            findLatestPublishedMock.mockResolvedValue(
                publishedNotice({ id: "not-a-uuid" }),
            );

            // Act
            const result = await createProcedureCorrigendum({
                procedure: amendment(),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(createLinkMock).not.toHaveBeenCalled();
            expect(syncBoundValuesMock).not.toHaveBeenCalled();
        });
        it("returns the failure when the corrigendum form cannot be created", async () => {
            // Arrange
            const creationFailure = failure({
                kind: failureKind.validation,
                messageKeyword: str.procedures.errors.notFound,
            });
            createCorrigendumFormMock.mockResolvedValue(creationFailure);

            // Act
            const result = await createProcedureCorrigendum({
                procedure: amendment(),
            });

            // Assert
            expect(result).toBe(creationFailure);
            expect(createLinkMock).not.toHaveBeenCalled();
            expect(syncBoundValuesMock).not.toHaveBeenCalled();
        });

        it("returns the failure when the concedent profile cannot be synced into the corrigendum form", async () => {
            // Arrange
            getConcedentProfileMock.mockResolvedValue(concedentProfile);
            const syncFailure = failure({
                kind: failureKind.validation,
                messageKeyword: str.procedures.errors.notFound,
            });
            syncConcedentMock.mockResolvedValue(syncFailure);

            // Act
            const result = await createProcedureCorrigendum({
                procedure: amendment(),
            });

            // Assert
            expect(result).toBe(syncFailure);
            expect(createLinkMock).toHaveBeenCalledTimes(1);
            expect(syncBoundValuesMock).not.toHaveBeenCalled();
        });
    });

    describe("success", () => {
        it("corrects the legacy TED notice of an above-threshold migrated procedure that has no published notice", async () => {
            // Arrange
            const procedure = migratedAboveThresholdAmendment();
            const prepared = {
                formKey: tedNoticeFormKey,
                initialAnswers: { values: {}, repeatableInstances: {} },
                correctedNoticeVersionIdentifier: legacyTedPublicationNumber,
            };
            findLatestPublishedMock.mockResolvedValue(null);
            prepareWithoutPredecessorMock.mockReturnValue(prepared);

            // Act
            const result = await createProcedureCorrigendum({ procedure });

            // Assert
            expectSuccessResult(result);
            expect(prepareWithoutPredecessorMock).toHaveBeenCalledWith({
                formKey: tedNoticeFormKey,
                corrigendum: {
                    changedNoticeVersionIdentifier: legacyTedPublicationNumber,
                },
            });
            expect(prepareCorrigendumMock).not.toHaveBeenCalled();
            expect(createCorrigendumFormMock).toHaveBeenCalledWith(prepared);
            expect(createLinkMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    kind: ProcedurePublicationKind.Corrigendum,
                    correctsPublicationId: null,
                }),
            );
            expect(syncBoundValuesMock).toHaveBeenCalledWith(
                corrigendumFormId,
                bindingResolver,
            );
        });

        it("refers a corrigendum of a migrated notice without a version identity to the migrated form", async () => {
            // Arrange
            resolveChangedNoticeMock.mockResolvedValue(null);
            getMigratedFormReferenceMock.mockResolvedValue(publishedFormId);

            // Act
            const result = await createProcedureCorrigendum({
                procedure: amendment(),
            });

            // Assert
            expectSuccessResult(result);
            expect(getMigratedFormReferenceMock).toHaveBeenCalledWith(
                publishedFormId,
            );
            expect(prepareCorrigendumMock).toHaveBeenCalledWith({
                previousPublicationFormId: publishedFormId,
                corrigendum: {
                    changedNoticeVersionIdentifier: publishedFormId,
                },
            });
            expect(createLinkMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    correctsPublicationId: publishedPublicationId,
                }),
            );
        });

        it("syncs the concedent profile into the corrigendum form before binding its values", async () => {
            // Arrange
            const procedure = amendment();
            getConcedentProfileMock.mockResolvedValue(concedentProfile);

            // Act
            const result = await createProcedureCorrigendum({ procedure });

            // Assert
            expectSuccessResult(result);
            expect(createLinkMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    procedureId,
                    publicationFormId: corrigendumFormId,
                    kind: ProcedurePublicationKind.Corrigendum,
                    correctsPublicationId: publishedPublicationId,
                }),
            );
            expect(syncConcedentMock).toHaveBeenCalledWith(
                corrigendumFormId,
                expect.objectContaining({
                    name: concedentProfile.organizationName,
                }),
            );
            expect(procedureBindingResolverMock).toHaveBeenCalledWith(
                procedure,
            );
            expect(syncBoundValuesMock).toHaveBeenCalledWith(
                corrigendumFormId,
                bindingResolver,
            );
            expect(result.value).toEqual({
                procedurePublicationId: expect.any(String),
                publicationFormId: corrigendumFormId,
                firstSectionId: "section-1",
            });
        });

        it("binds the corrigendum without syncing a concedent profile when none is published", async () => {
            // Act
            const result = await createProcedureCorrigendum({
                procedure: amendment(),
            });

            // Assert
            expectSuccessResult(result);
            expect(syncConcedentMock).not.toHaveBeenCalled();
            expect(createLinkMock).toHaveBeenCalledTimes(1);
        });
    });
});
