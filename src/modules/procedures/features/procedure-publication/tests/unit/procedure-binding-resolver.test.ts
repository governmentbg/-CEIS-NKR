import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The grantor block is the resolver's one read outside the procedure, so the
// core contract is stubbed rather than reached.
vi.mock("@/modules/core/contract", () => ({
    getConcedentOrganizationNameAndType: vi.fn(),
}));

import { createUuid } from "@/building-blocks/domain/ids";
import { nutsCodes, settlements } from "@/building-blocks/domain/nomenclatures";
import { getConcedentOrganizationNameAndType } from "@/modules/core/contract";
import { expectSuccessResult } from "@/tests/default-assertions";
import { ConcessionSubjectType } from "../../../procedure/domain/concession-subject-type";
import { ConstructionSubType } from "../../../procedure/domain/construction-sub-type";
import { Procedure } from "../../../procedure/domain/procedure";
import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import { ProcedureType } from "../../../procedure/domain/procedure-type";
import { ServicesSubType } from "../../../procedure/domain/services-sub-type";
import { createProcedureBindingResolver } from "../../application/procedure-binding-resolver";

const concessionName = "Coastal parking concession";
const subjectShortDescription = "A".repeat(60);
const objectShortDescription = "B".repeat(40);
const concessionTerritory = "C".repeat(40);
const estimatedValueEur = 1_500_000;
const cpvMain = "45000000";
const cpvAdditional = ["34928480", "45233140"];
const euProjectInfo = "Operational Programme Transport project";
const maxDurationMonths = 240;
const awardCriteria = [
    { criterionName: "Highest concession fee", relativeWeight: 60 },
    { criterionName: "Investment programme", relativeWeight: 40 },
];
const seededSettlement = settlements.all[0];
const objectSettlement = seededSettlement.id;
const objectMunicipality = seededSettlement.municipalityId;
const seededLevel3NutsCode = nutsCodes.all.find((code) =>
    nutsCodes.isLevel3(code.id),
);
const seededCoarseNutsCode = nutsCodes.all.find(
    (code) => !nutsCodes.isLevel3(code.id),
);
if (!seededLevel3NutsCode || !seededCoarseNutsCode) {
    throw new Error(
        "Expected the nuts nomenclature to hold both level-3 and coarser codes.",
    );
}
const objectNutsCode = seededLevel3NutsCode.id;
type StubConcedent = NonNullable<
    Awaited<ReturnType<typeof getConcedentOrganizationNameAndType>>
>;

const primaryConcedentOrganizationId = createUuid();
const secondaryConcedentOrganizationId = createUuid();
const tertiaryConcedentOrganizationId = createUuid();
const primaryConcedent: StubConcedent = {
    organizationName: "Министерство на туризма",
    concedentName: "Министър на туризма",
    concedentType: "state",
};
const secondaryConcedent: StubConcedent = {
    organizationName: "Община Варна",
    concedentName: "Кмет на община Варна",
    concedentType: "municipal",
};
const tertiaryConcedent: StubConcedent = {
    organizationName: "Министерство на културата",
    concedentName: "Министър на културата",
    concedentType: "state",
};
const concedentsByOrganizationId: Record<string, StubConcedent> = {
    [primaryConcedentOrganizationId]: primaryConcedent,
    [secondaryConcedentOrganizationId]: secondaryConcedent,
    [tertiaryConcedentOrganizationId]: tertiaryConcedent,
};
const getConcedentMock = vi.mocked(getConcedentOrganizationNameAndType);
const now = new Date("2026-01-05T09:00:00.000Z");
// 14:30 Sofia time, expressed as the UTC instant a picker would produce in
// winter (+02:00), so the split must read the registry zone rather than UTC.
const submissionDeadline = new Date("2026-03-02T12:30:00.000Z");

// The names the procedure itself states, deliberately unlike the profiles'
// current names, so a test can tell which one a source answered from.
const snapshotConcedentName = "Министър на туризма към откриването";

function snapshotJointConcedentName(index: number): string {
    return `Съвместен концедент ${index + 1} към откриването`;
}

function buildDraftProcedure(
    jointConcedentOrganizationIds: readonly string[] = [],
): Procedure {
    const createResult = Procedure.create({
        concedentOrganizationId: primaryConcedentOrganizationId,
        concessionName,
        isAboveEuropeanThreshold: true,
        concedentName: snapshotConcedentName,
        jointConcedents: jointConcedentOrganizationIds.map(
            (organizationId, index) => ({
                organizationId,
                concedentName: snapshotJointConcedentName(index),
            }),
        ),
    });
    expectSuccessResult(createResult);

    return createResult.value.procedure;
}

function buildPopulatedProcedure(
    procedureType: ProcedureType = ProcedureType.Open,
): Procedure {
    const procedure = buildDraftProcedure();

    const updateResult = procedure.updateDraftBasicData({
        concessionName,
        concessionSubjectType: ConcessionSubjectType.Construction,
        constructionSubTypes: [
            ConstructionSubType.NewBuild,
            ConstructionSubType.Business,
        ],
        isSectorActivity: true,
        isReservedConcession: false,
        subjectShortDescription,
        objectShortDescription,
        concessionTerritory,
        objectSettlement,
        objectMunicipality,
        objectNutsCode,
        estimatedValueEur,
        maxDurationMonths,
        durationCanChangeByOffer: true,
        submissionDeadline,
        awardCriteria,
        cpvMain,
        cpvAdditional,
        procedureType,
        euFunded: true,
        euProjectInfo,
    });
    expectSuccessResult(updateResult);

    return procedure;
}

function buildMigratedProcedure(
    concessionSubjectType: ConcessionSubjectType,
    overrides: Partial<ConstructorParameters<typeof Procedure>[0]> = {},
): Procedure {
    return new Procedure({
        id: createUuid(),
        concedentOrganizationId: primaryConcedentOrganizationId,
        status: ProcedureStatus.Draft,
        deletedAt: null,
        concessionName,
        isAboveEuropeanThreshold: false,
        isMigrated: true,
        basicDataEnrichedAt: null,
        legacyOjsNumber: null,
        estimatedValueBgn: null,
        concessionSubjectType,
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
        procedureType: null,
        submissionDeadline: null,
        awardCriteria: null,
        euFunded: null,
        euProjectInfo: null,
        batchId: null,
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

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
    getConcedentMock.mockReset();
    getConcedentMock.mockImplementation(
        async (organizationId: string) =>
            concedentsByOrganizationId[organizationId] ?? null,
    );
});

afterEach(() => {
    vi.useRealTimers();
});

describe("createProcedureBindingResolver", () => {
    describe("success", () => {
        it("maps populated procedure fields to their source ids", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildPopulatedProcedure(),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.concessionName",
                "procedure.subjectShortDescription",
                "procedure.estimatedValueEur",
                "procedure.cpvMain",
                "procedure.euProjectInfo",
            ]);

            // Assert
            expect(resolved["procedure.concessionName"]).toBe(concessionName);
            expect(resolved["procedure.subjectShortDescription"]).toBe(
                subjectShortDescription,
            );
            expect(resolved["procedure.estimatedValueEur"]).toBe(
                String(estimatedValueEur),
            );
            expect(resolved["procedure.cpvMain"]).toBe(cpvMain);
            expect(resolved["procedure.euProjectInfo"]).toBe(euProjectInfo);
        });

        it("keeps the stored approval decision of a migrated procedure, which has no opening decision", () => {
            // Arrange
            const procedure = buildMigratedProcedure(
                ConcessionSubjectType.Construction,
            );

            // Act
            const resolver = createProcedureBindingResolver(procedure);

            // Assert
            expect([...(resolver.blankTolerantSourceIds ?? [])]).toEqual([
                "openingDecision.decisionNumber",
                "openingDecision.decisionDate",
            ]);
        });

        it("tolerates no blank source of a procedure created in the registry", () => {
            // Arrange
            const procedure = buildPopulatedProcedure();

            // Act
            const resolver = createProcedureBindingResolver(procedure);

            // Assert
            expect(resolver.blankTolerantSourceIds).toBeUndefined();
        });

        it("maps the concession subject type to the contract-nature code", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildPopulatedProcedure(),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.contractNature",
            ]);

            // Assert
            expect(resolved["procedure.contractNature"]).toBe("works");
        });

        it("maps a legacy concession subject type to an empty contract-nature code", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildMigratedProcedure(ConcessionSubjectType.LegacyUseZk2018),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.contractNature",
            ]);

            // Assert
            expect(resolved["procedure.contractNature"]).toBe("");
        });

        it("maps the procedure type to the procurement-procedure-type code", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildPopulatedProcedure(),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.procedureType",
            ]);

            // Assert
            expect(resolved["procedure.procedureType"]).toBe("open");
        });

        it("returns an empty procedure-type code for a social-specific procedure", async () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const updateResult = procedure.updateDraftBasicData({
                concessionName,
                procedureType: ProcedureType.SocialSpecific,
            });
            expectSuccessResult(updateResult);
            const resolver = createProcedureBindingResolver(procedure);

            // Act
            const resolved = await resolver.resolve([
                "procedure.procedureType",
            ]);

            // Assert
            expect(resolved["procedure.procedureType"]).toBe("");
        });

        it("maps the concession territory to the territory description", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildPopulatedProcedure(),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.concessionTerritory",
            ]);

            // Assert
            expect(resolved["procedure.concessionTerritory"]).toBe(
                concessionTerritory,
            );
        });

        it("concatenates the subject and object descriptions into the lot description", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildPopulatedProcedure(),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.lotDescription",
            ]);

            // Assert
            expect(resolved["procedure.lotDescription"]).toBe(
                `${subjectShortDescription}\n\n${objectShortDescription}`,
            );
        });

        it("maps the EU funding flag to the eu-funded code", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildPopulatedProcedure(),
            );

            // Act
            const resolved = await resolver.resolve(["procedure.euFundedCode"]);

            // Assert
            expect(resolved["procedure.euFundedCode"]).toBe("eu-funds");
        });

        it("maps a not-EU-funded procedure to the no-eu-funds code", async () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const updateResult = procedure.updateDraftBasicData({
                concessionName,
                euFunded: false,
            });
            expectSuccessResult(updateResult);
            const resolver = createProcedureBindingResolver(procedure);

            // Act
            const resolved = await resolver.resolve(["procedure.euFundedCode"]);

            // Assert
            expect(resolved["procedure.euFundedCode"]).toBe("no-eu-funds");
        });

        it("returns the additional CPV codes as an array", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildPopulatedProcedure(),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.cpvAdditional",
            ]);

            // Assert
            expect(resolved["procedure.cpvAdditional"]).toEqual(cpvAdditional);
        });

        it("maps absent optional fields to empty values", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildDraftProcedure(),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.subjectShortDescription",
                "procedure.concessionTerritory",
                "procedure.lotDescription",
                "procedure.estimatedValueEur",
                "procedure.cpvMain",
                "procedure.cpvAdditional",
                "procedure.contractNature",
                "procedure.procedureType",
                "procedure.euFundedCode",
                "procedure.euProjectInfo",
            ]);

            // Assert
            expect(resolved["procedure.subjectShortDescription"]).toBe("");
            expect(resolved["procedure.concessionTerritory"]).toBe("");
            expect(resolved["procedure.lotDescription"]).toBe("");
            expect(resolved["procedure.estimatedValueEur"]).toBe("");
            expect(resolved["procedure.cpvMain"]).toBe("");
            expect(resolved["procedure.cpvAdditional"]).toEqual([]);
            expect(resolved["procedure.contractNature"]).toBe("");
            expect(resolved["procedure.procedureType"]).toBe("");
            expect(resolved["procedure.euFundedCode"]).toBe("");
            expect(resolved["procedure.euProjectInfo"]).toBe("");
        });

        it("maps the concession subject type to the Bulgarian option value", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildPopulatedProcedure(),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.concessionSubjectTypeCode",
            ]);

            // Assert
            expect(resolved["procedure.concessionSubjectTypeCode"]).toBe(
                "construction",
            );
        });

        it.each([
            ConcessionSubjectType.LegacyUseZk2018,
            ConcessionSubjectType.LegacyConstructionZk2006,
            ConcessionSubjectType.LegacyServicesZk2006,
            ConcessionSubjectType.LegacySpecialUseStatePropertyZk1995,
            ConcessionSubjectType.LegacySpecialUseMunicipalPropertyZos,
        ])(
            "maps the legacy subject %s to an empty subject-type code",
            async (concessionSubjectType) => {
                // Arrange
                const resolver = createProcedureBindingResolver(
                    buildMigratedProcedure(concessionSubjectType),
                );

                // Act
                const resolved = await resolver.resolve([
                    "procedure.concessionSubjectTypeCode",
                ]);

                // Assert
                expect(resolved["procedure.concessionSubjectTypeCode"]).toBe(
                    "",
                );
            },
        );

        it("maps each construction sub-type to its own checkbox membership", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildPopulatedProcedure(),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.constructionIncludesConstructionExecution",
                "procedure.constructionIncludesEconomicActivities",
                "procedure.constructionIncludesCurrentRepairAndMaintenance",
            ]);

            // Assert
            expect(
                resolved["procedure.constructionIncludesConstructionExecution"],
            ).toBe("true");
            expect(
                resolved["procedure.constructionIncludesEconomicActivities"],
            ).toBe("true");
            expect(
                resolved[
                    "procedure.constructionIncludesCurrentRepairAndMaintenance"
                ],
            ).toBe("false");
        });

        it("maps a services sub-type set independently of the construction one", async () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const updateResult = procedure.updateDraftBasicData({
                concessionName,
                concessionSubjectType: ConcessionSubjectType.Services,
                servicesSubTypes: [ServicesSubType.SocialAnnex3],
            });
            expectSuccessResult(updateResult);
            const resolver = createProcedureBindingResolver(procedure);

            // Act
            const resolved = await resolver.resolve([
                "procedure.servicesIncludesSocialOrSpecificServices",
                "procedure.servicesIncludesWorksArt723",
            ]);

            // Assert
            expect(
                resolved["procedure.servicesIncludesSocialOrSpecificServices"],
            ).toBe("true");
            expect(resolved["procedure.servicesIncludesWorksArt723"]).toBe(
                "false",
            );
        });

        it("maps the stored booleans to the yes/no option values", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildPopulatedProcedure(),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.isSectoralActivityCode",
                "procedure.isReservedConcessionCode",
                "procedure.durationCanChangeByOfferCode",
                "procedure.euFundedProjectCode",
            ]);

            // Assert
            expect(resolved["procedure.isSectoralActivityCode"]).toBe("yes");
            expect(resolved["procedure.isReservedConcessionCode"]).toBe("no");
            expect(resolved["procedure.durationCanChangeByOfferCode"]).toBe(
                "yes",
            );
            expect(resolved["procedure.euFundedProjectCode"]).toBe("yes");
        });

        it("leaves an unanswered boolean empty rather than asserting no", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildDraftProcedure(),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.isSectoralActivityCode",
                "procedure.isReservedConcessionCode",
            ]);

            // Assert
            expect(resolved["procedure.isSectoralActivityCode"]).toBe("");
            expect(resolved["procedure.isReservedConcessionCode"]).toBe("");
        });

        it("splits the submission deadline into a registry-zone date and time", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildPopulatedProcedure(),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.submissionDeadlineDate",
                "procedure.submissionDeadlineTime",
            ]);

            // Assert
            expect(resolved["procedure.submissionDeadlineDate"]).toBe(
                "2026-03-02",
            );
            expect(resolved["procedure.submissionDeadlineTime"]).toBe("14:30");
        });

        it("fills only the tender deadline pair for an open procedure", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildPopulatedProcedure(ProcedureType.Open),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.tenderSubmissionDeadlineDate",
                "procedure.tenderSubmissionDeadlineTime",
                "procedure.requestSubmissionDeadlineDate",
                "procedure.requestSubmissionDeadlineTime",
            ]);

            // Assert
            expect(resolved["procedure.tenderSubmissionDeadlineDate"]).toBe(
                "2026-03-02",
            );
            expect(resolved["procedure.tenderSubmissionDeadlineTime"]).toBe(
                "14:30",
            );
            expect(resolved["procedure.requestSubmissionDeadlineDate"]).toBe(
                "",
            );
            expect(resolved["procedure.requestSubmissionDeadlineTime"]).toBe(
                "",
            );
        });

        it("fills only the request deadline pair for a competitive dialogue", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildPopulatedProcedure(ProcedureType.CompetitiveDialogue),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.tenderSubmissionDeadlineDate",
                "procedure.tenderSubmissionDeadlineTime",
                "procedure.requestSubmissionDeadlineDate",
                "procedure.requestSubmissionDeadlineTime",
            ]);

            // Assert
            expect(resolved["procedure.tenderSubmissionDeadlineDate"]).toBe("");
            expect(resolved["procedure.tenderSubmissionDeadlineTime"]).toBe("");
            expect(resolved["procedure.requestSubmissionDeadlineDate"]).toBe(
                "2026-03-02",
            );
            expect(resolved["procedure.requestSubmissionDeadlineTime"]).toBe(
                "14:30",
            );
        });

        it("fills the interest expression deadline pair from the submission deadline for an open procedure", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildPopulatedProcedure(ProcedureType.Open),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.interestExpressionDeadlineDate",
                "procedure.interestExpressionDeadlineTime",
            ]);

            // Assert
            expect(resolved["procedure.interestExpressionDeadlineDate"]).toBe(
                "2026-03-02",
            );
            expect(resolved["procedure.interestExpressionDeadlineTime"]).toBe(
                "14:30",
            );
        });

        it("fills the interest expression deadline pair from the submission deadline for a social-specific procedure alike", async () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const updateResult = procedure.updateDraftBasicData({
                concessionName,
                concessionSubjectType: ConcessionSubjectType.Services,
                servicesSubTypes: [ServicesSubType.SocialAnnex3],
                procedureType: ProcedureType.SocialSpecific,
                submissionDeadline,
            });
            expectSuccessResult(updateResult);
            const resolver = createProcedureBindingResolver(procedure);

            // Act
            const resolved = await resolver.resolve([
                "procedure.interestExpressionDeadlineDate",
                "procedure.interestExpressionDeadlineTime",
                "procedure.tenderSubmissionDeadlineDate",
                "procedure.requestSubmissionDeadlineDate",
            ]);

            // Assert
            expect(resolved["procedure.interestExpressionDeadlineDate"]).toBe(
                "2026-03-02",
            );
            expect(resolved["procedure.interestExpressionDeadlineTime"]).toBe(
                "14:30",
            );
            expect(resolved["procedure.tenderSubmissionDeadlineDate"]).toBe("");
            expect(resolved["procedure.requestSubmissionDeadlineDate"]).toBe(
                "",
            );
        });

        it("leaves the interest expression deadline pair empty without a submission deadline", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildDraftProcedure(),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.interestExpressionDeadlineDate",
                "procedure.interestExpressionDeadlineTime",
            ]);

            // Assert
            expect(resolved["procedure.interestExpressionDeadlineDate"]).toBe(
                "",
            );
            expect(resolved["procedure.interestExpressionDeadlineTime"]).toBe(
                "",
            );
        });

        it("returns the award criteria as index-aligned name and weight arrays", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildPopulatedProcedure(),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.awardCriteriaNames",
                "procedure.awardCriteriaWeights",
            ]);

            // Assert
            expect(resolved["procedure.awardCriteriaNames"]).toEqual([
                awardCriteria[0]?.criterionName,
                awardCriteria[1]?.criterionName,
            ]);
            expect(resolved["procedure.awardCriteriaWeights"]).toEqual([
                String(awardCriteria[0]?.relativeWeight),
                String(awardCriteria[1]?.relativeWeight),
            ]);
        });

        it("returns the concession location as index-aligned single-entry columns", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildPopulatedProcedure(),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.objectLocationSettlements",
                "procedure.objectLocationSettlementNames",
                "procedure.objectLocationMunicipalities",
                "procedure.objectLocationNutsCodes",
                "procedure.objectNutsLvl3Code",
            ]);

            // Assert
            expect(resolved["procedure.objectLocationSettlements"]).toEqual([
                objectSettlement,
            ]);
            expect(resolved["procedure.objectLocationSettlementNames"]).toEqual(
                [seededSettlement.name],
            );
            expect(resolved["procedure.objectLocationMunicipalities"]).toEqual([
                objectMunicipality,
            ]);
            expect(resolved["procedure.objectLocationNutsCodes"]).toEqual([
                objectNutsCode,
            ]);
            expect(resolved["procedure.objectNutsLvl3Code"]).toBe(
                objectNutsCode,
            );
        });

        it("resolves an empty level-3 nuts code for a coarser register code", async () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const updateResult = procedure.updateDraftBasicData({
                concessionName,
                objectSettlement,
                objectMunicipality,
                objectNutsCode: seededCoarseNutsCode.id,
            });
            expectSuccessResult(updateResult);
            const resolver = createProcedureBindingResolver(procedure);

            // Act
            const resolved = await resolver.resolve([
                "procedure.objectLocationSettlementNames",
                "procedure.objectLocationNutsCodes",
                "procedure.objectNutsLvl3Code",
            ]);

            // Assert
            expect(resolved["procedure.objectLocationSettlementNames"]).toEqual(
                [seededSettlement.name],
            );
            expect(resolved["procedure.objectLocationNutsCodes"]).toEqual([
                seededCoarseNutsCode.id,
            ]);
            expect(resolved["procedure.objectNutsLvl3Code"]).toBe("");
        });

        it("returns empty location columns when the procedure names no location", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildDraftProcedure(),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.objectLocationSettlements",
                "procedure.objectLocationSettlementNames",
                "procedure.objectLocationMunicipalities",
                "procedure.objectLocationNutsCodes",
                "procedure.objectNutsLvl3Code",
            ]);

            // Assert
            expect(resolved["procedure.objectLocationSettlements"]).toEqual([]);
            expect(resolved["procedure.objectLocationSettlementNames"]).toEqual(
                [],
            );
            expect(resolved["procedure.objectLocationMunicipalities"]).toEqual(
                [],
            );
            expect(resolved["procedure.objectLocationNutsCodes"]).toEqual([]);
            expect(resolved["procedure.objectNutsLvl3Code"]).toBe("");
        });

        it("returns empty location columns when the procedure location is partly filled", async () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const updateResult = procedure.updateDraftBasicData({
                concessionName,
                objectSettlement,
                objectMunicipality,
            });
            expectSuccessResult(updateResult);
            const resolver = createProcedureBindingResolver(procedure);

            // Act
            const resolved = await resolver.resolve([
                "procedure.objectLocationSettlements",
                "procedure.objectLocationSettlementNames",
                "procedure.objectLocationMunicipalities",
                "procedure.objectLocationNutsCodes",
                "procedure.objectNutsLvl3Code",
            ]);

            // Assert
            expect(resolved["procedure.objectLocationSettlements"]).toEqual([]);
            expect(resolved["procedure.objectLocationSettlementNames"]).toEqual(
                [],
            );
            expect(resolved["procedure.objectLocationMunicipalities"]).toEqual(
                [],
            );
            expect(resolved["procedure.objectLocationNutsCodes"]).toEqual([]);
            expect(resolved["procedure.objectNutsLvl3Code"]).toBe("");
        });

        it("returns the maximum duration as a string", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildPopulatedProcedure(),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.maxDurationMonths",
            ]);

            // Assert
            expect(resolved["procedure.maxDurationMonths"]).toBe(
                String(maxDurationMonths),
            );
        });

        it("returns only the requested source ids", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildPopulatedProcedure(),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.concessionName",
            ]);

            // Assert
            expect(Object.keys(resolved)).toEqual(["procedure.concessionName"]);
        });

        it("omits a requested source id that the procedure does not carry", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildPopulatedProcedure(),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.concessionName",
                "procedure.noSuchSourceId",
            ]);

            // Assert
            expect(Object.keys(resolved)).toEqual(["procedure.concessionName"]);
        });

        it("keeps the settlement name empty when the settlement id is outside the nomenclature", async () => {
            // Arrange
            const unknownSettlementId = createUuid();
            const resolver = createProcedureBindingResolver(
                buildMigratedProcedure(ConcessionSubjectType.Construction, {
                    objectSettlement: unknownSettlementId,
                    objectMunicipality,
                    objectNutsCode,
                }),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.objectLocationSettlements",
                "procedure.objectLocationSettlementNames",
            ]);

            // Assert
            expect(resolved["procedure.objectLocationSettlements"]).toEqual([
                unknownSettlementId,
            ]);
            expect(resolved["procedure.objectLocationSettlementNames"]).toEqual(
                [""],
            );
        });

        it("answers the concedent name from the procedure rather than the concedent profile", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildDraftProcedure(),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.concedentName",
            ]);

            // Assert
            expect(resolved["procedure.concedentName"]).toBe(
                snapshotConcedentName,
            );
            expect(getConcedentMock).not.toHaveBeenCalled();
        });

        it("maps a joint procedure to the joint grantor option and one authority row per concedent, primary first, named as the procedure states them", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildDraftProcedure([
                    secondaryConcedentOrganizationId,
                    tertiaryConcedentOrganizationId,
                ]),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.grantorTypeCode",
                "procedure.jointAuthorityNames",
                "procedure.jointAuthorityTypes",
            ]);

            // Assert
            expect(resolved["procedure.grantorTypeCode"]).toBe(
                "jointConcessionAuthority",
            );
            expect(resolved["procedure.jointAuthorityNames"]).toEqual([
                snapshotConcedentName,
                snapshotJointConcedentName(0),
                snapshotJointConcedentName(1),
            ]);
            expect(resolved["procedure.jointAuthorityTypes"]).toEqual([
                "Министър",
                "Кмет на община",
                "Министър",
            ]);
        });

        it.each([
            { concedentType: "state" as const, grantorTypeCode: "minister" },
            { concedentType: "municipal" as const, grantorTypeCode: "mayor" },
        ])(
            "maps a non-joint $concedentType procedure to $grantorTypeCode with no authority rows",
            async ({ concedentType, grantorTypeCode }) => {
                // Arrange
                getConcedentMock.mockResolvedValue({
                    ...primaryConcedent,
                    concedentType,
                });
                const resolver = createProcedureBindingResolver(
                    buildDraftProcedure(),
                );

                // Act
                const resolved = await resolver.resolve([
                    "procedure.grantorTypeCode",
                    "procedure.jointAuthorityNames",
                    "procedure.jointAuthorityTypes",
                ]);

                // Assert
                expect(resolved["procedure.grantorTypeCode"]).toBe(
                    grantorTypeCode,
                );
                expect(resolved["procedure.jointAuthorityNames"]).toEqual([]);
                expect(resolved["procedure.jointAuthorityTypes"]).toEqual([]);
            },
        );

        it("leaves the grantor type empty when the primary concedent cannot be read", async () => {
            // Arrange
            getConcedentMock.mockResolvedValue(null);
            const resolver = createProcedureBindingResolver(
                buildDraftProcedure(),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.grantorTypeCode",
                "procedure.jointAuthorityNames",
            ]);

            // Assert
            expect(resolved["procedure.grantorTypeCode"]).toBe("");
            expect(resolved["procedure.jointAuthorityNames"]).toEqual([]);
        });

        it("reads no concedent when the notice asks for none of the grantor sources", async () => {
            // Arrange
            const resolver = createProcedureBindingResolver(
                buildDraftProcedure([secondaryConcedentOrganizationId]),
            );

            // Act
            await resolver.resolve(["procedure.concessionName"]);

            // Assert
            expect(getConcedentMock).not.toHaveBeenCalled();
        });
    });
});
