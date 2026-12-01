import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import {
    BgPublicationFormKey,
    TedPublicationFormKey,
} from "@/building-blocks/publication-forms-shared/domain";
import * as procedureFeature from "../../../procedure";
import { ConcessionSubjectType } from "../../../procedure/domain/concession-subject-type";
import { Procedure } from "../../../procedure/domain/procedure";
import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import { ProcedureType } from "../../../procedure/domain/procedure-type";
import * as terminationDecisionReads from "../../../termination-decision/application/get-termination-decision-by-procedure-id/get-termination-decision-by-procedure-id";
import { RepeatProcedureConditionType } from "../../../termination-decision/domain/repeat-procedure-condition-type";
import {
    TerminationDecision,
    type TerminationDocumentationChange,
    type TerminationOpeningNoticeChange,
} from "../../../termination-decision/domain/termination-decision";
import { TerminationDecisionStatus } from "../../../termination-decision/domain/termination-decision-status";
import { TerminationDecisionType } from "../../../termination-decision/domain/termination-decision-type";
import { TerminationLegalBasis } from "../../../termination-decision/domain/termination-legal-basis";
import { getTerminationLegalBasisText } from "../../../termination-decision/domain/termination-legal-basis-text";
import { createProcedureBindingResolver } from "../../application/procedure-binding-resolver";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";
import {
    type PublishedPublicationRecord,
    procedurePublicationReadOnlyRepository,
} from "../../infrastructure/procedure-publication-read-only-repository";

const concedentOrganizationId = createUuid();
const sourceProcedureId = createUuid();
const batchId = createUuid();
const registryId = "BG-1-2-2026-000123";
const legacyOjsNumber = "2018/S 123-456789";

const repeatSourceIds = [
    "previousProcedure.initialNoticePublicationSource",
    "previousProcedure.initialNoticePublicationNumber",
    "previousProcedure.initialNoticePublicationDate",
    "previousProcedure.hasCorrections",
    "previousProcedure.correctionPublicationSources",
    "previousProcedure.correctionPublicationNumbers",
    "previousProcedure.correctionPublicationDates",
    "previousProcedure.registryId",
    "terminationDecision.legalBasisText",
    "terminationDecision.additionalLegalBasis",
    "terminationDecision.factualCircumstances",
    "terminationDecision.number",
    "terminationDecision.date",
    "terminationDecision.repeatConditionsMode",
    "terminationDecision.noticeChangeLocations",
    "terminationDecision.noticeChangePreviousTexts",
    "terminationDecision.noticeChangeNewTexts",
    "terminationDecision.documentationChangeLocations",
    "terminationDecision.documentationChangePreviousTexts",
    "terminationDecision.documentationChangeNewTexts",
];

function buildProcedure(
    overrides: Partial<ConstructorParameters<typeof Procedure>[0]> = {},
): Procedure {
    return new Procedure({
        id: createUuid(),
        concedentOrganizationId,
        status: ProcedureStatus.Draft,
        deletedAt: null,
        concessionName: "Плаж „Северен“",
        isAboveEuropeanThreshold: true,
        isMigrated: false,
        basicDataEnrichedAt: null,
        legacyOjsNumber: null,
        estimatedValueBgn: null,
        concessionSubjectType: ConcessionSubjectType.Services,
        constructionSubTypes: [],
        servicesSubTypes: [],
        isSectorActivity: null,
        isReservedConcession: null,
        subjectShortDescription: null,
        cpvMain: null,
        cpvAdditional: [],
        businessActivities: [],
        objectSettlement: null,
        objectMunicipality: null,
        objectNutsCode: null,
        objectShortDescription: null,
        concessionTerritory: null,
        hasAccessories: null,
        accessoriesDescription: null,
        geoLat: null,
        geoLng: null,
        estimatedValueEur: null,
        maxDurationMonths: null,
        durationCanChangeByOffer: null,
        procedureType: ProcedureType.Open,
        submissionDeadline: null,
        awardCriteria: null,
        euFunded: null,
        euProjectInfo: null,
        batchId,
        concedentName: "Кмет на община Тестово",
        jointConcedents: [],
        amendmentOfProcedureId: null,
        repeatOfProcedureId: null,
        finishedAt: null,
        suspendedAt: null,
        resumptionAt: null,
        originalSubmissionDeadline: null,
        ...overrides,
    });
}

function buildRepeatProcedure(
    overrides: Partial<ConstructorParameters<typeof Procedure>[0]> = {},
): Procedure {
    return buildProcedure({
        repeatOfProcedureId: sourceProcedureId,
        ...overrides,
    });
}

function buildTerminationDecision(
    overrides: Partial<
        ConstructorParameters<typeof TerminationDecision>[0]
    > = {},
): TerminationDecision {
    return new TerminationDecision({
        id: createUuid(),
        procedureId: sourceProcedureId,
        isForProcedureAboveEuropeanThreshold: true,
        isForOpenProcedure: true,
        status: TerminationDecisionStatus.Signed,
        terminationDecisionType:
            TerminationDecisionType.TerminateAndRepeatProcedure,
        terminationLegalBasis: TerminationLegalBasis.Art117_1_1,
        additionalLegalBasis: null,
        factualCircumstances: "Не е подадена нито една оферта.",
        motives: "Мотиви",
        additionalDispositiveItems: [],
        newProcedureConcessionName: null,
        newProcedureOpeningNoticeType: null,
        hasContractEntryConditions: null,
        contractEntryConditions: [],
        repeatProcedureConditionType:
            RepeatProcedureConditionType.SameConditionsExceptDeadlines,
        openingNoticeChanges: [],
        documentationChanges: [],
        approvalActAuthority: null,
        approvalActNumber: null,
        approvalActDate: null,
        signatoryName: null,
        signedTerminationDecisionDocumentId: createUuid(),
        decisionNumber: "РД-15-112",
        decisionDate: new Date("2026-09-14T00:00:00.000Z"),
        ...overrides,
    });
}

function publication(
    kind: ProcedurePublicationKind,
    formKey: string,
    overrides: Partial<PublishedPublicationRecord> = {},
): PublishedPublicationRecord {
    return {
        id: createUuid(),
        kind,
        formKey,
        noticeIdentifier: createUuid(),
        publicationNumber: null,
        publishedAt: new Date("2026-05-04T08:00:00.000Z"),
        stateGazetteIssueNumber: null,
        stateGazetteIssueDate: null,
        ...overrides,
    };
}

let getProcedureMock: MockInstance<typeof procedureFeature.getProcedure>;
let getBatchNumberMock: MockInstance<
    typeof procedureFeature.getProcedureBatchPublicationNumber
>;
let findPublishedMock: MockInstance<
    typeof procedurePublicationReadOnlyRepository.findPublishedByProcedureId
>;
let getTerminationDecisionMock: MockInstance<
    typeof terminationDecisionReads.getTerminationDecisionByProcedureId
>;

beforeEach(() => {
    getProcedureMock = vi
        .spyOn(procedureFeature, "getProcedure")
        .mockResolvedValue(buildProcedure({ id: sourceProcedureId }));
    getBatchNumberMock = vi
        .spyOn(procedureFeature, "getProcedureBatchPublicationNumber")
        .mockResolvedValue(registryId);
    findPublishedMock = vi
        .spyOn(
            procedurePublicationReadOnlyRepository,
            "findPublishedByProcedureId",
        )
        .mockResolvedValue([]);
    getTerminationDecisionMock = vi
        .spyOn(terminationDecisionReads, "getTerminationDecisionByProcedureId")
        .mockResolvedValue(buildTerminationDecision());
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("createProcedureBindingResolver for the repeat procedure notice", () => {
    describe("success", () => {
        it("cites a TED opening notice of the terminated procedure by TED's number and publication date", async () => {
            // Arrange
            const publicationNumber = "123456-2026";
            findPublishedMock.mockResolvedValue([
                publication(
                    ProcedurePublicationKind.ConcessionNotice,
                    TedPublicationFormKey.ConcessionNotice,
                    {
                        publicationNumber,
                        publishedAt: new Date("2026-05-04T22:30:00.000Z"),
                    },
                ),
            ]);
            const resolver = createProcedureBindingResolver(
                buildRepeatProcedure(),
            );

            // Act
            const resolved = await resolver.resolve(repeatSourceIds);

            // Assert
            expect(findPublishedMock).toHaveBeenCalledWith(sourceProcedureId);
            expect(
                resolved["previousProcedure.initialNoticePublicationSource"],
            ).toBe("OJ_EU");
            expect(
                resolved["previousProcedure.initialNoticePublicationNumber"],
            ).toBe(publicationNumber);
            // 22:30 UTC is already the next day in Sofia.
            expect(
                resolved["previousProcedure.initialNoticePublicationDate"],
            ).toBe("2026-05-05");
        });

        it("cites a Bulgarian opening notice of the terminated procedure by its Държавен вестник issue", async () => {
            // Arrange
            const stateGazetteIssueNumber = "бр. 41 от 2026 г.";
            findPublishedMock.mockResolvedValue([
                publication(
                    ProcedurePublicationKind.ConcessionNotice,
                    BgPublicationFormKey.ProcedureOpeningNotice,
                    {
                        publicationNumber: "F-000123",
                        stateGazetteIssueNumber,
                        stateGazetteIssueDate: new Date(
                            "2026-05-12T00:00:00.000Z",
                        ),
                    },
                ),
            ]);
            const resolver = createProcedureBindingResolver(
                buildRepeatProcedure({ isAboveEuropeanThreshold: false }),
            );

            // Act
            const resolved = await resolver.resolve(repeatSourceIds);

            // Assert
            expect(
                resolved["previousProcedure.initialNoticePublicationSource"],
            ).toBe("STATE_GAZETTE");
            expect(
                resolved["previousProcedure.initialNoticePublicationNumber"],
            ).toBe(stateGazetteIssueNumber);
            expect(
                resolved["previousProcedure.initialNoticePublicationDate"],
            ).toBe("2026-05-12");
        });

        it("cites a migrated above-threshold source by its OJ S number with no date", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(
                buildProcedure({
                    id: sourceProcedureId,
                    isMigrated: true,
                    legacyOjsNumber,
                }),
            );
            const resolver = createProcedureBindingResolver(
                buildRepeatProcedure(),
            );

            // Act
            const resolved = await resolver.resolve(repeatSourceIds);

            // Assert
            expect(
                resolved["previousProcedure.initialNoticePublicationSource"],
            ).toBe("OJ_EU");
            expect(
                resolved["previousProcedure.initialNoticePublicationNumber"],
            ).toBe(legacyOjsNumber);
            expect(
                resolved["previousProcedure.initialNoticePublicationDate"],
            ).toBe("");
        });

        it("answers no and binds no rows for a source without corrections", async () => {
            // Arrange
            findPublishedMock.mockResolvedValue([
                publication(
                    ProcedurePublicationKind.ConcessionNotice,
                    TedPublicationFormKey.ConcessionNotice,
                    { publicationNumber: "123456-2026" },
                ),
            ]);
            const resolver = createProcedureBindingResolver(
                buildRepeatProcedure(),
            );

            // Act
            const resolved = await resolver.resolve(repeatSourceIds);

            // Assert
            expect(resolved["previousProcedure.hasCorrections"]).toBe("no");
            expect(
                resolved["previousProcedure.correctionPublicationSources"],
            ).toEqual([]);
        });

        it("lists the source's published corrections oldest first, each by its own publisher", async () => {
            // Arrange
            findPublishedMock.mockResolvedValue([
                publication(
                    ProcedurePublicationKind.ConcessionNotice,
                    BgPublicationFormKey.ProcedureOpeningNotice,
                    { stateGazetteIssueNumber: "бр. 10 от 2026 г." },
                ),
                publication(
                    ProcedurePublicationKind.Corrigendum,
                    BgPublicationFormKey.ProcedureOpeningNotice,
                    {
                        stateGazetteIssueNumber: "бр. 20 от 2026 г.",
                        stateGazetteIssueDate: new Date(
                            "2026-03-10T00:00:00.000Z",
                        ),
                    },
                ),
                publication(
                    ProcedurePublicationKind.Corrigendum,
                    BgPublicationFormKey.ProcedureOpeningNotice,
                    { stateGazetteIssueNumber: null },
                ),
            ]);
            const resolver = createProcedureBindingResolver(
                buildRepeatProcedure({ isAboveEuropeanThreshold: false }),
            );

            // Act
            const resolved = await resolver.resolve(repeatSourceIds);

            // Assert
            expect(resolved["previousProcedure.hasCorrections"]).toBe("yes");
            expect(
                resolved["previousProcedure.correctionPublicationSources"],
            ).toEqual(["STATE_GAZETTE", "STATE_GAZETTE"]);
            expect(
                resolved["previousProcedure.correctionPublicationNumbers"],
            ).toEqual(["бр. 20 от 2026 г.", ""]);
            expect(
                resolved["previousProcedure.correctionPublicationDates"],
            ).toEqual(["2026-03-10", ""]);
        });

        it("reads the registry file's Lot ID off the repeat's own batch", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildRepeatProcedure(),
            );

            // Act
            const resolved = await resolver.resolve(repeatSourceIds);

            // Assert
            expect(getBatchNumberMock).toHaveBeenCalledWith(batchId);
            expect(resolved["previousProcedure.registryId"]).toBe(registryId);
        });

        it.each([
            [
                RepeatProcedureConditionType.SameConditionsExceptDeadlines,
                "SAME_CONDITIONS",
            ],
            [
                RepeatProcedureConditionType.WithApprovedChanges,
                "NON_SUBSTANTIAL_CHANGES",
            ],
        ])(
            "maps the decision's %s to the notice's %s",
            async (repeatProcedureConditionType, conditionsMode) => {
                // Arrange
                getTerminationDecisionMock.mockResolvedValue(
                    buildTerminationDecision({ repeatProcedureConditionType }),
                );
                const resolver = createProcedureBindingResolver(
                    buildRepeatProcedure(),
                );

                // Act
                const resolved = await resolver.resolve(repeatSourceIds);

                // Assert
                expect(getTerminationDecisionMock).toHaveBeenCalledWith(
                    sourceProcedureId,
                );
                expect(
                    resolved["terminationDecision.repeatConditionsMode"],
                ).toBe(conditionsMode);
            },
        );

        it("states the decision's statutory basis, circumstances, number and date", async () => {
            // Arrange
            const decision = buildTerminationDecision();
            getTerminationDecisionMock.mockResolvedValue(decision);
            const resolver = createProcedureBindingResolver(
                buildRepeatProcedure(),
            );

            // Act
            const resolved = await resolver.resolve(repeatSourceIds);

            // Assert
            expect(resolved["terminationDecision.legalBasisText"]).toBe(
                getTerminationLegalBasisText(TerminationLegalBasis.Art117_1_1),
            );
            expect(resolved["terminationDecision.additionalLegalBasis"]).toBe(
                "",
            );
            expect(resolved["terminationDecision.factualCircumstances"]).toBe(
                decision.factualCircumstances,
            );
            expect(resolved["terminationDecision.number"]).toBe(
                decision.decisionNumber,
            );
            expect(resolved["terminationDecision.date"]).toBe("2026-09-14");
        });

        it("states the additional legal basis as its own value", async () => {
            // Arrange
            const additionalLegalBasis =
                "чл. 118, ал. 3 от Закона за концесиите";
            getTerminationDecisionMock.mockResolvedValue(
                buildTerminationDecision({ additionalLegalBasis }),
            );
            const resolver = createProcedureBindingResolver(
                buildRepeatProcedure(),
            );

            // Act
            const resolved = await resolver.resolve(repeatSourceIds);

            // Assert
            expect(resolved["terminationDecision.additionalLegalBasis"]).toBe(
                additionalLegalBasis,
            );
            expect(
                resolved["terminationDecision.legalBasisText"],
            ).not.toContain(additionalLegalBasis);
        });

        it("returns the decision's change rows as index-aligned columns, an added row's «Вместо» empty", async () => {
            // Arrange
            const openingNoticeChanges: TerminationOpeningNoticeChange[] = [
                {
                    noticeSectionReference: "II.2.4",
                    oldText: "",
                    newText: "Нова точка.",
                },
                {
                    noticeSectionReference: "III.1.2",
                    oldText: "Стар текст",
                    newText: "Нов текст",
                },
            ];
            const documentationChanges: TerminationDocumentationChange[] = [
                {
                    documentSectionReference: "Раздел V, т. 3, стр. 12",
                    oldText: "Стара",
                    newText: "Нова",
                },
            ];
            getTerminationDecisionMock.mockResolvedValue(
                buildTerminationDecision({
                    repeatProcedureConditionType:
                        RepeatProcedureConditionType.WithApprovedChanges,
                    openingNoticeChanges,
                    documentationChanges,
                }),
            );
            const resolver = createProcedureBindingResolver(
                buildRepeatProcedure(),
            );

            // Act
            const resolved = await resolver.resolve(repeatSourceIds);

            // Assert
            expect(
                resolved["terminationDecision.noticeChangeLocations"],
            ).toEqual(["II.2.4", "III.1.2"]);
            expect(
                resolved["terminationDecision.noticeChangePreviousTexts"],
            ).toEqual(["", "Стар текст"]);
            expect(
                resolved["terminationDecision.noticeChangeNewTexts"],
            ).toEqual(["Нова точка.", "Нов текст"]);
            expect(
                resolved["terminationDecision.documentationChangeLocations"],
            ).toEqual(["Раздел V, т. 3, стр. 12"]);
            expect(
                resolved[
                    "terminationDecision.documentationChangePreviousTexts"
                ],
            ).toEqual(["Стара"]);
            expect(
                resolved["terminationDecision.documentationChangeNewTexts"],
            ).toEqual(["Нова"]);
        });

        it("reads the source through the repeat an amendment amends", async () => {
            // Arrange
            const repeatProcedure = buildRepeatProcedure();
            getProcedureMock.mockImplementation(async (procedureId) =>
                procedureId === repeatProcedure.id
                    ? repeatProcedure
                    : buildProcedure({ id: sourceProcedureId }),
            );
            const amendment = buildProcedure({
                batchId: null,
                amendmentOfProcedureId: repeatProcedure.id,
            });
            const resolver = createProcedureBindingResolver(amendment);

            // Act
            const resolved = await resolver.resolve(repeatSourceIds);

            // Assert
            expect(findPublishedMock).toHaveBeenCalledWith(sourceProcedureId);
            expect(getBatchNumberMock).toHaveBeenCalledWith(batchId);
            expect(resolved["previousProcedure.registryId"]).toBe(registryId);
        });

        it("reads nothing about a source for a procedure that repeats none", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(buildProcedure());

            // Act
            const resolved = await resolver.resolve(repeatSourceIds);

            // Assert
            expect(resolved).toEqual({});
            expect(getProcedureMock).not.toHaveBeenCalled();
            expect(findPublishedMock).not.toHaveBeenCalled();
            expect(getTerminationDecisionMock).not.toHaveBeenCalled();
        });

        it("reads nothing about the source when the notice asks for none of its ids", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildRepeatProcedure(),
            );

            // Act
            await resolver.resolve(["procedure.concessionName"]);

            // Assert
            expect(getProcedureMock).not.toHaveBeenCalled();
            expect(getTerminationDecisionMock).not.toHaveBeenCalled();
        });

        it.each([
            [ProcedureType.Open, "open", "заявления и оферти"],
            [
                ProcedureType.CompetitiveNegotiation,
                "competitiveNegotiation",
                "заявления",
            ],
            [
                ProcedureType.CompetitiveDialogue,
                "competitiveDialogue",
                "заявления и предварителни оферти",
            ],
            [
                ProcedureType.SocialSpecific,
                "art52_3",
                "оферти и/или други документи, определени от концедента",
            ],
        ])(
            "names a %s repeat as %s receiving %s",
            async (procedureType, procedureTypeCode, submissionTypeText) => {
                // Arrange
                const resolver = createProcedureBindingResolver(
                    buildRepeatProcedure({ procedureType }),
                );

                // Act
                const resolved = await resolver.resolve([
                    "procedure.procedureTypeCode",
                    "procedure.repeatSubmissionTypeText",
                ]);

                // Assert
                expect(resolved["procedure.procedureTypeCode"]).toBe(
                    procedureTypeCode,
                );
                expect(resolved["procedure.repeatSubmissionTypeText"]).toBe(
                    submissionTypeText,
                );
            },
        );

        it("leaves the procedure type and submission type empty while the type is unanswered", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildRepeatProcedure({ procedureType: null }),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.procedureTypeCode",
                "procedure.repeatSubmissionTypeText",
            ]);

            // Assert
            expect(resolved["procedure.procedureTypeCode"]).toBe("");
            expect(resolved["procedure.repeatSubmissionTypeText"]).toBe("");
        });
    });
});
