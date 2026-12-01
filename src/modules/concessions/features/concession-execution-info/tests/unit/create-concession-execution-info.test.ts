import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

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
            createForm: vi.fn(),
            getFirstSectionId: vi.fn(),
            syncBoundValues: vi.fn(),
        },
    }),
);
vi.mock(
    "../../infrastructure/concession-execution-info-read-only-repository",
    () => ({
        concessionExecutionInfoReadOnlyRepository: {
            findLatestPublishedAnswersBeforeYear: vi.fn(),
        },
    }),
);
vi.mock("../../infrastructure/concession-execution-info-repository", () => ({
    concessionExecutionInfoRepository: { create: vi.fn() },
}));
vi.mock("../../application/concession-execution-info-binding-resolver", () => ({
    preloadConcessionExecutionInfoBindingResolver: vi.fn(),
}));

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    BgPublicationFormKey,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { preloadConcessionExecutionInfoBindingResolver } from "../../application/concession-execution-info-binding-resolver";
import { createConcessionExecutionInfo } from "../../application/create-concession-execution-info/create-concession-execution-info";
import * as executionInfoRules from "../../domain/concession-execution-info-rules";
import { concessionExecutionInfoReadOnlyRepository } from "../../infrastructure/concession-execution-info-read-only-repository";
import { concessionExecutionInfoRepository } from "../../infrastructure/concession-execution-info-repository";
import {
    buildConcession,
    fixtureConcessionId,
    fixturePublicationFormId,
    fixtureReportingYear,
} from "./concession-execution-info-fixtures";

const createFormMock = vi.mocked(publicationFormService.createForm);
const syncBoundValuesMock = vi.mocked(publicationFormService.syncBoundValues);
const getFirstSectionIdMock = vi.mocked(
    publicationFormService.getFirstSectionId,
);
const findLatestAnswersMock = vi.mocked(
    concessionExecutionInfoReadOnlyRepository.findLatestPublishedAnswersBeforeYear,
);
const createExecutionInfoMock = vi.mocked(
    concessionExecutionInfoRepository.create,
);
const preloadResolverMock = vi.mocked(
    preloadConcessionExecutionInfoBindingResolver,
);

const now = new Date("2026-10-14T10:00:00.000Z");
const firstSectionId = "section-1";
const zkConcessionOverrides = {
    law: ConcessionLaw.Zk,
    origin: ConcessionOrigin.Procedure,
};
const hiddenBasicData = {
    concessionaireName: "Концесионер ЕООД",
    worksVolume: "Изграждане на подход, 240 кв. м",
    services: [
        {
            key: "019ee082-1de6-7000-a92b-01af505a2be1",
            name: "Наем на чадъри",
            cpvCode: "92610000",
            priceEur: 12.5,
        },
    ],
    contractSignedOn: new Date("2026-03-10T00:00:00.000Z"),
};

let validateReportingYearMock: MockInstance<
    typeof executionInfoRules.validateReportingYear
>;
const resolver = vi.fn();
const createdForm = {
    formId: fixturePublicationFormId,
};

beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(now);
    validateReportingYearMock = vi
        .spyOn(executionInfoRules, "validateReportingYear")
        .mockReturnValue(success());
    preloadResolverMock.mockResolvedValue(resolver as never);
    findLatestAnswersMock.mockResolvedValue(null);
    createFormMock.mockResolvedValue(success(createdForm) as never);
    syncBoundValuesMock.mockResolvedValue(success());
    getFirstSectionIdMock.mockResolvedValue(firstSectionId);
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe("createConcessionExecutionInfo", () => {
    describe("success", () => {
        it("creates the report form seeded from a ЗК concession's own facts and returns its identifiers", async () => {
            // Arrange
            const concession = buildConcession(zkConcessionOverrides);

            // Act
            const result = await createConcessionExecutionInfo({
                concession,
                reportingYear: fixtureReportingYear,
            });

            // Assert
            expect(createFormMock).toHaveBeenCalledWith({
                formKey: BgPublicationFormKey.ConcessionExecutionInfo,
                seed: {
                    concessionExecution: expect.objectContaining({
                        concessionaireName: undefined,
                        services: [],
                        economicActivities: [],
                    }),
                },
            });
            expect(createFormMock.mock.calls[0][0]).not.toHaveProperty(
                "previousNoticeAnswers",
            );
            expect(createExecutionInfoMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    concessionId: fixtureConcessionId,
                    publicationFormId: fixturePublicationFormId,
                    reportingYear: fixtureReportingYear,
                }),
            );
            expect(syncBoundValuesMock).toHaveBeenCalledWith(
                fixturePublicationFormId,
                resolver,
            );
            const createdExecutionInfo =
                createExecutionInfoMock.mock.calls[0][0];
            expect(result).toEqual({
                isSuccess: true,
                value: {
                    executionInfoId: createdExecutionInfo.id,
                    publicationFormId: fixturePublicationFormId,
                    firstSectionId,
                },
            });
        });

        it("seeds a ЗК concession's concessionaire, works and services into the report", async () => {
            // Arrange
            const concession = buildConcession({
                ...zkConcessionOverrides,
                ...hiddenBasicData,
            });

            // Act
            await createConcessionExecutionInfo({
                concession,
                reportingYear: fixtureReportingYear,
            });

            // Assert
            expect(createFormMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    seed: {
                        concessionExecution: expect.objectContaining({
                            concessionaireName:
                                hiddenBasicData.concessionaireName,
                            worksVolume: hiddenBasicData.worksVolume,
                            services: [
                                {
                                    name: hiddenBasicData.services[0].name,
                                    cpvCode:
                                        hiddenBasicData.services[0].cpvCode,
                                },
                            ],
                        }),
                    },
                }),
            );
            expect(validateReportingYearMock).toHaveBeenCalledWith(
                fixtureReportingYear,
                hiddenBasicData.contractSignedOn,
                now,
            );
        });

        // ADR 0037: the register no longer holds these facts for a special-law
        // concession, so values left in its hidden columns must not leak into
        // the report or bound its reporting year.
        it("seeds nothing and checks the year against no signing date for a special-law concession with stale hidden values", async () => {
            // Arrange
            const concession = buildConcession(hiddenBasicData);

            // Act
            const result = await createConcessionExecutionInfo({
                concession,
                reportingYear: fixtureReportingYear,
            });

            // Assert
            expect(result.isSuccess).toBe(true);
            expect(createFormMock).toHaveBeenCalledWith({
                formKey: BgPublicationFormKey.ConcessionExecutionInfo,
                seed: {},
            });
            expect(validateReportingYearMock).toHaveBeenCalledWith(
                fixtureReportingYear,
                null,
                now,
            );
        });

        it("starts the report from the standing answers of the latest published earlier year", async () => {
            // Arrange
            const previousAnswers = {
                formKey: BgPublicationFormKey.ConcessionExecutionInfo,
                providerVersion: "v1",
                values: { "concessionaireName#0": "Концесионер ЕООД" },
                repeatableInstances: {},
            };
            findLatestAnswersMock.mockResolvedValue(previousAnswers);

            // Act
            await createConcessionExecutionInfo({
                concession: buildConcession(),
                reportingYear: fixtureReportingYear,
            });

            // Assert
            expect(findLatestAnswersMock).toHaveBeenCalledWith(
                fixtureConcessionId,
                fixtureReportingYear,
            );
            expect(createFormMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    previousNoticeAnswers: previousAnswers,
                }),
            );
        });
    });

    describe("failure", () => {
        it("returns the form creation failure without writing the report", async () => {
            // Arrange
            const creationFailure = failure({
                kind: failureKind.state,
                messageKeyword: "publicationForms.errors.invalid",
            });
            createFormMock.mockResolvedValue(creationFailure as never);

            // Act
            const result = await createConcessionExecutionInfo({
                concession: buildConcession(),
                reportingYear: fixtureReportingYear,
            });

            // Assert
            expect(result).toBe(creationFailure);
            expect(createExecutionInfoMock).not.toHaveBeenCalled();
            expect(syncBoundValuesMock).not.toHaveBeenCalled();
        });

        it("returns a validation failure without writing the report when the form id is not a uuid", async () => {
            // Arrange
            createFormMock.mockResolvedValue(
                success({ formId: "not-a-uuid" }) as never,
            );

            // Act
            const result = await createConcessionExecutionInfo({
                concession: buildConcession(),
                reportingYear: fixtureReportingYear,
            });

            // Assert
            expect(result.isSuccess).toBe(false);
            expect(result).toMatchObject({
                error: { kind: failureKind.validation },
            });
            expect(createExecutionInfoMock).not.toHaveBeenCalled();
        });

        it("returns the binding synchronisation failure after writing the report", async () => {
            // Arrange
            const syncFailure = failure({
                kind: failureKind.state,
                messageKeyword: "publicationForms.errors.notEditable",
            });
            syncBoundValuesMock.mockResolvedValue(syncFailure as never);

            // Act
            const result = await createConcessionExecutionInfo({
                concession: buildConcession(),
                reportingYear: fixtureReportingYear,
            });

            // Assert
            expect(result).toBe(syncFailure);
            expect(createExecutionInfoMock).toHaveBeenCalledTimes(1);
            expect(getFirstSectionIdMock).not.toHaveBeenCalled();
        });
    });
});
