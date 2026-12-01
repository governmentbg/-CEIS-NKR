import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import type { JointConcedent } from "@/building-blocks/domain/joint-concedent";
import {
    cpvCodes,
    municipalities,
    nutsCodes,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import { failureKind } from "@/building-blocks/domain/result";
import { StringType } from "@/building-blocks/domain/string-type";
import { validation } from "@/building-blocks/domain/validation";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import { ConcessionSubjectType } from "../../domain/concession-subject-type";
import { ConstructionSubType } from "../../domain/construction-sub-type";
import { ProcedureCompletedEvent } from "../../domain/domain-events";
import {
    type CreateProcedureInput,
    Procedure,
    type ProcedureEnrichBasicDataInput,
    type ProcedureProps,
    type ProcedureUpdateDraftBasicDataInput,
} from "../../domain/procedure";
import { ProcedureStatus } from "../../domain/procedure-status";
import { ProcedureType } from "../../domain/procedure-type";
import { ServicesSubType } from "../../domain/services-sub-type";

const NOW = new Date("2026-06-25T12:00:00.000Z");
const EARLIER = new Date("2026-03-01T09:00:00.000Z");
const FUTURE_DEADLINE = new Date("2027-01-01T00:00:00.000Z");
const PAST_DEADLINE = new Date("2025-01-01T00:00:00.000Z");

const seededSettlement = settlements.all[0];
const objectSettlement = seededSettlement.id;
const objectMunicipality = seededSettlement.municipalityId;
const objectNutsCode = nutsCodes.all[0].id;
const cpvMainCode = cpvCodes.all[0].id;
const cpvAdditionalCode = cpvCodes.all[1].id;
const cpvAdditionalCodes = cpvCodes.all.slice(0, 11).map((cpv) => cpv.id);
const otherMunicipality = (() => {
    const municipality = municipalities.all.find(
        (candidate) => candidate.id !== objectMunicipality,
    );

    if (!municipality) {
        throw new Error(
            "Expected procedure test nomenclatures to include a second municipality.",
        );
    }

    return municipality.id;
})();

function buildProcedureProps(
    overrides: Partial<ProcedureProps> = {},
): ProcedureProps {
    return {
        id: "019ee082-1de6-7000-a92b-01af505a2bb6",
        concedentOrganizationId: "11111111-1111-7111-8111-111111111111",
        status: ProcedureStatus.Draft,
        deletedAt: null,
        concessionName: "Valid concession name",
        isMigrated: false,
        basicDataEnrichedAt: null,
        legacyOjsNumber: null,
        estimatedValueBgn: null,
        isAboveEuropeanThreshold: false,
        concessionSubjectType: null,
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
    };
}

function buildDraftProcedure(
    overrides: Partial<ProcedureProps> = {},
): Procedure {
    return new Procedure(buildProcedureProps(overrides));
}

function buildCompleteProps(
    overrides: Partial<ProcedureProps> = {},
): ProcedureProps {
    return buildProcedureProps({
        concessionSubjectType: ConcessionSubjectType.Services,
        servicesSubTypes: [ServicesSubType.Business],
        isSectorActivity: false,
        isReservedConcession: false,
        subjectShortDescription: "x".repeat(60),
        cpvMain: cpvMainCode,
        objectSettlement,
        objectMunicipality,
        objectNutsCode,
        objectShortDescription: "x".repeat(40),
        geoLat: 42,
        geoLng: 23,
        estimatedValueEur: 1_000_000,
        maxDurationMonths: 120,
        durationCanChangeByOffer: false,
        procedureType: ProcedureType.Open,
        submissionDeadline: FUTURE_DEADLINE,
        awardCriteria: [{ criterionName: "Price", relativeWeight: 100 }],
        euFunded: false,
        ...overrides,
    });
}

function toJointConcedents(
    organizationIds: readonly string[],
): JointConcedent[] {
    return organizationIds.map((organizationId, index) => ({
        organizationId,
        concedentName: `Министър на партньор ${index + 1}`,
    }));
}

function buildCreateInput(
    overrides: Partial<CreateProcedureInput> = {},
): CreateProcedureInput {
    return {
        concedentOrganizationId: "11111111-1111-7111-8111-111111111111",
        concessionName: "Valid concession name",
        isAboveEuropeanThreshold: false,
        concedentName: "Кмет на община Тестово",
        jointConcedents: [],
        ...overrides,
    };
}

function buildUpdateInput(
    overrides: Partial<ProcedureUpdateDraftBasicDataInput> = {},
): ProcedureUpdateDraftBasicDataInput {
    return {
        concessionName: "Valid concession name",
        ...overrides,
    };
}

function buildMigratedOpenProcedure(
    overrides: Partial<ProcedureProps> = {},
): Procedure {
    return new Procedure(
        buildCompleteProps({
            status: ProcedureStatus.Open,
            isMigrated: true,
            basicDataEnrichedAt: null,
            batchId: "77777777-7777-7777-8777-777777777777",
            ...overrides,
        }),
    );
}

function buildEnrichInput(
    procedure: Procedure,
    overrides: Partial<ProcedureEnrichBasicDataInput> = {},
): ProcedureEnrichBasicDataInput {
    return {
        concessionName: procedure.concessionName,
        concedentName: "Кмет на община Тестово",
        jointConcedentNames: [],
        concessionSubjectType: procedure.concessionSubjectType,
        constructionSubTypes: procedure.constructionSubTypes,
        servicesSubTypes: procedure.servicesSubTypes,
        isSectorActivity: procedure.isSectorActivity,
        isReservedConcession: procedure.isReservedConcession,
        subjectShortDescription: procedure.subjectShortDescription,
        cpvMain: procedure.cpvMain,
        cpvAdditional: procedure.cpvAdditional,
        businessActivities: procedure.businessActivities,
        objectSettlement: procedure.objectSettlement,
        objectMunicipality: procedure.objectMunicipality,
        objectNutsCode: procedure.objectNutsCode,
        objectShortDescription: procedure.objectShortDescription,
        concessionTerritory: procedure.concessionTerritory,
        hasAccessories: procedure.hasAccessories,
        accessoriesDescription: procedure.accessoriesDescription,
        geoLat: procedure.geoLat,
        geoLng: procedure.geoLng,
        estimatedValueEur: procedure.estimatedValueEur,
        maxDurationMonths: procedure.maxDurationMonths,
        durationCanChangeByOffer: procedure.durationCanChangeByOffer,
        procedureType: procedure.procedureType,
        submissionDeadline: procedure.submissionDeadline,
        awardCriteria: procedure.awardCriteria,
        euFunded: procedure.euFunded,
        euProjectInfo: procedure.euProjectInfo,
        ...overrides,
    };
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
});

afterEach(() => {
    vi.useRealTimers();
});

describe("Procedure.create", () => {
    describe("success", () => {
        it("trims the concession name, starts in draft, and defaults optional fields", () => {
            // Arrange
            const concessionName = "New concession project";
            const concedentOrganizationId =
                "22222222-2222-7222-8222-222222222222";
            const isAboveEuropeanThreshold = true;
            const input = buildCreateInput({
                concedentOrganizationId,
                concessionName: `  ${concessionName}  `,
                isAboveEuropeanThreshold,
            });

            // Act
            const result = Procedure.create(input);

            // Assert
            expectSuccessResult(result);
            const { procedure } = result.value;
            expect(procedure.id).toBeTruthy();
            expect(procedure.concedentOrganizationId).toBe(
                concedentOrganizationId,
            );
            expect(procedure.status).toBe(ProcedureStatus.Draft);
            expect(procedure.concessionName).toBe(concessionName);
            expect(procedure.isAboveEuropeanThreshold).toBe(
                isAboveEuropeanThreshold,
            );
            expect(procedure.concessionSubjectType).toBeNull();
            expect(procedure.constructionSubTypes).toEqual([]);
            expect(procedure.servicesSubTypes).toEqual([]);
            expect(procedure.isSectorActivity).toBeNull();
            expect(procedure.isReservedConcession).toBeNull();
            expect(procedure.subjectShortDescription).toBeNull();
            expect(procedure.cpvMain).toBeNull();
            expect(procedure.cpvAdditional).toEqual([]);
            expect(procedure.businessActivities).toEqual([]);
            expect(procedure.objectSettlement).toBeNull();
            expect(procedure.objectMunicipality).toBeNull();
            expect(procedure.objectNutsCode).toBeNull();
            expect(procedure.objectShortDescription).toBeNull();
            expect(procedure.concessionTerritory).toBeNull();
            expect(procedure.hasAccessories).toBeNull();
            expect(procedure.accessoriesDescription).toBeNull();
            expect(procedure.geoLat).toBeNull();
            expect(procedure.geoLng).toBeNull();
            expect(procedure.estimatedValueEur).toBeNull();
            expect(procedure.maxDurationMonths).toBeNull();
            expect(procedure.durationCanChangeByOffer).toBeNull();
            expect(procedure.procedureType).toBeNull();
            expect(procedure.submissionDeadline).toBeNull();
            expect(procedure.awardCriteria).toBeNull();
            expect(procedure.euFunded).toBeNull();
            expect(procedure.euProjectInfo).toBeNull();
            expect(procedure.amendmentOfProcedureId).toBeNull();
            expect(procedure.jointConcedentOrganizationIds).toEqual([]);
            expect(procedure.isJointProcedure).toBe(false);
        });

        it("stores the other concedents of a joint concession in the order named", () => {
            // Arrange
            const jointConcedentOrganizationIds = [
                "44444444-4444-7444-8444-444444444444",
                "33333333-3333-7333-8333-333333333333",
            ];
            const input = buildCreateInput({
                jointConcedents: toJointConcedents(
                    jointConcedentOrganizationIds,
                ),
            });

            // Act
            const result = Procedure.create(input);

            // Assert
            expectSuccessResult(result);
            const { procedure } = result.value;
            expect(procedure.jointConcedentOrganizationIds).toEqual(
                jointConcedentOrganizationIds,
            );
            expect(procedure.isJointProcedure).toBe(true);
        });

        it("accepts a concession name over TED's limit but within the general one below the EU threshold", () => {
            // Arrange
            const input = buildCreateInput({
                isAboveEuropeanThreshold: false,
                concessionName: "x".repeat(StringType.Text400 + 1),
            });

            // Act
            const result = Procedure.create(input);

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("rejects a blank concession name", () => {
            // Arrange
            const input = buildCreateInput({ concessionName: "   " });

            // Act
            const result = Procedure.create(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionName"]],
            });
        });

        it("rejects a concession name shorter than the minimum length", () => {
            // Arrange
            const input = buildCreateInput({ concessionName: "short" });

            // Act
            const result = Procedure.create(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionName"]],
            });
        });

        it("rejects a concession name exceeding the maximum length below the EU threshold", () => {
            // Arrange
            const input = buildCreateInput({
                isAboveEuropeanThreshold: false,
                concessionName: "x".repeat(StringType.Text1000 + 1),
            });

            // Act
            const result = Procedure.create(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionName"]],
            });
        });

        it("rejects a concession name exceeding TED's shorter limit above the EU threshold", () => {
            // Arrange
            const input = buildCreateInput({
                isAboveEuropeanThreshold: true,
                concessionName: "x".repeat(StringType.Text400 + 1),
            });

            // Act
            const result = Procedure.create(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionName"]],
            });
        });

        it("rejects a joint concedent named twice", () => {
            // Arrange
            const jointConcedentOrganizationId =
                "33333333-3333-7333-8333-333333333333";
            const input = buildCreateInput({
                jointConcedents: toJointConcedents([
                    jointConcedentOrganizationId,
                    jointConcedentOrganizationId,
                ]),
            });

            // Act
            const result = Procedure.create(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["jointConcedentOrganizationIds"]],
            });
        });

        it("rejects the conducting concedent named as its own joint concedent", () => {
            // Arrange
            const concedentOrganizationId =
                "11111111-1111-7111-8111-111111111111";
            const input = buildCreateInput({
                concedentOrganizationId,
                jointConcedents: toJointConcedents([concedentOrganizationId]),
            });

            // Act
            const result = Procedure.create(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["jointConcedentOrganizationIds"]],
            });
        });
    });
});

describe("Procedure.ensureInDraftStatus", () => {
    describe("success", () => {
        it("passes when the procedure is in draft status", () => {
            // Arrange
            const procedure = buildDraftProcedure();

            // Act
            const result = procedure.ensureInDraftStatus();

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("rejects when the procedure is not in draft status", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Open,
            });

            // Act
            const result = procedure.ensureInDraftStatus();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

describe("Procedure.ensureExistingDocumentsEditable", () => {
    describe("success", () => {
        it.each([
            ProcedureStatus.Draft,
            ProcedureStatus.PendingPublication,
            ProcedureStatus.Completed,
            ProcedureStatus.Terminated,
        ])("allows a procedure in %s", (status) => {
            // Arrange
            const procedure = buildDraftProcedure({ status });

            // Act
            const result = procedure.ensureExistingDocumentsEditable();

            // Assert
            expectSuccessResult(result);
        });

        it("allows an amendment of an open procedure", () => {
            // Arrange
            const amendment = buildDraftProcedure({
                amendmentOfProcedureId: "33333333-3333-7333-8333-333333333333",
            });

            // Act
            const result = amendment.ensureExistingDocumentsEditable();

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it.each([ProcedureStatus.Open, ProcedureStatus.Suspended])(
            "rejects a procedure in %s",
            (status) => {
                // Arrange
                const procedure = buildDraftProcedure({ status });

                // Act
                const result = procedure.ensureExistingDocumentsEditable();

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
                expect(result.error.messageKeyword).toBe(
                    keywords.procedures.errors
                        .procedureDocumentsChangeRequiresAmendment,
                );
            },
        );

        it.each([ProcedureStatus.Open, ProcedureStatus.Suspended])(
            "rejects a migrated procedure in %s awaiting enrichment",
            (status) => {
                // Arrange
                const procedure = buildMigratedOpenProcedure({ status });

                // Act
                const result = procedure.ensureExistingDocumentsEditable();

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
                expect(result.error.messageKeyword).toBe(
                    keywords.migratedRecord.errors.awaitingEnrichment,
                );
            },
        );

        it("rejects a migrated open procedure once its basic data is enriched", () => {
            // Arrange
            const procedure = buildMigratedOpenProcedure({
                basicDataEnrichedAt: EARLIER,
            });

            // Act
            const result = procedure.ensureExistingDocumentsEditable();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .procedureDocumentsChangeRequiresAmendment,
            );
        });
    });
});

describe("Procedure.isAwaitingEnrichment", () => {
    describe("success", () => {
        it.each([ProcedureStatus.Open, ProcedureStatus.Suspended])(
            "returns true for a migrated %s procedure not yet enriched",
            (status) => {
                // Arrange
                const procedure = buildDraftProcedure({
                    status,
                    isMigrated: true,
                    basicDataEnrichedAt: null,
                });

                // Act
                const isAwaitingEnrichment = procedure.isAwaitingEnrichment;

                // Assert
                expect(isAwaitingEnrichment).toBe(true);
            },
        );

        it.each([
            ProcedureStatus.Draft,
            ProcedureStatus.PendingPublication,
            ProcedureStatus.Completed,
            ProcedureStatus.Terminated,
            ProcedureStatus.Deleted,
        ])(
            "returns false for a migrated %s procedure not yet enriched",
            (status) => {
                // Arrange
                const procedure = buildDraftProcedure({
                    status,
                    isMigrated: true,
                    basicDataEnrichedAt: null,
                });

                // Act
                const isAwaitingEnrichment = procedure.isAwaitingEnrichment;

                // Assert
                expect(isAwaitingEnrichment).toBe(false);
            },
        );

        it("returns false for a migrated open procedure already enriched", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Open,
                isMigrated: true,
                basicDataEnrichedAt: new Date("2026-10-19T08:00:00.000Z"),
            });

            // Act
            const isAwaitingEnrichment = procedure.isAwaitingEnrichment;

            // Assert
            expect(isAwaitingEnrichment).toBe(false);
        });

        it("returns false for an open procedure created in the registry", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Open,
                isMigrated: false,
                basicDataEnrichedAt: null,
            });

            // Act
            const isAwaitingEnrichment = procedure.isAwaitingEnrichment;

            // Assert
            expect(isAwaitingEnrichment).toBe(false);
        });
    });
});

describe("Procedure.enrichMigratedBasicData", () => {
    describe("success", () => {
        it("applies the submitted basic data and records when it was enriched", () => {
            // Arrange
            const procedure = buildMigratedOpenProcedure();
            const concessionName = "Enriched concession name";
            const estimatedValueEur = 2_500_000;
            const input = buildEnrichInput(procedure, {
                concessionName,
                estimatedValueEur,
            });

            // Act
            const result = procedure.enrichMigratedBasicData(input, NOW);

            // Assert
            expectSuccessResult(result);
            expect(procedure.concessionName).toBe(concessionName);
            expect(procedure.estimatedValueEur).toBe(estimatedValueEur);
            expect(procedure.basicDataEnrichedAt).toEqual(NOW);
            expect(procedure.isAwaitingEnrichment).toBe(false);
            expect(procedure.status).toBe(ProcedureStatus.Open);
        });

        it.each([ProcedureStatus.Open, ProcedureStatus.Suspended])(
            "accepts the unchanged past deadline of a %s procedure",
            (status) => {
                // Arrange
                const procedure = buildMigratedOpenProcedure({
                    status,
                    submissionDeadline: PAST_DEADLINE,
                });
                const input = buildEnrichInput(procedure, {
                    submissionDeadline: new Date(PAST_DEADLINE),
                });

                // Act
                const result = procedure.enrichMigratedBasicData(input, NOW);

                // Assert
                expectSuccessResult(result);
                expect(procedure.submissionDeadline).toEqual(PAST_DEADLINE);
            },
        );

        it.each([ProcedureStatus.Open, ProcedureStatus.Suspended])(
            "moves the past deadline of a %s procedure to a future one",
            (status) => {
                // Arrange
                const procedure = buildMigratedOpenProcedure({
                    status,
                    submissionDeadline: PAST_DEADLINE,
                });
                const input = buildEnrichInput(procedure, {
                    submissionDeadline: FUTURE_DEADLINE,
                });

                // Act
                const result = procedure.enrichMigratedBasicData(input, NOW);

                // Assert
                expectSuccessResult(result);
                expect(procedure.submissionDeadline).toEqual(FUTURE_DEADLINE);
            },
        );

        it.each([ProcedureStatus.Open, ProcedureStatus.Suspended])(
            "corrects the past deadline of a %s procedure to another past one",
            (status) => {
                // Arrange
                const correctedDeadline = new Date("2024-06-01T09:00:00.000Z");
                const procedure = buildMigratedOpenProcedure({
                    status,
                    submissionDeadline: PAST_DEADLINE,
                });
                const input = buildEnrichInput(procedure, {
                    submissionDeadline: correctedDeadline,
                });

                // Act
                const result = procedure.enrichMigratedBasicData(input, NOW);

                // Assert
                expectSuccessResult(result);
                expect(procedure.submissionDeadline).toEqual(correctedDeadline);
                expect(procedure.status).toBe(status);
            },
        );

        it("moves a future deadline to a past one", () => {
            // Arrange
            const procedure = buildMigratedOpenProcedure({
                submissionDeadline: FUTURE_DEADLINE,
            });
            const input = buildEnrichInput(procedure, {
                submissionDeadline: PAST_DEADLINE,
            });

            // Act
            const result = procedure.enrichMigratedBasicData(input, NOW);

            // Assert
            expectSuccessResult(result);
            expect(procedure.submissionDeadline).toEqual(PAST_DEADLINE);
        });

        it.each([ProcedureStatus.Open, ProcedureStatus.Suspended])(
            "sets a past deadline on a %s procedure migrated without one",
            (status) => {
                // Arrange
                const procedure = buildMigratedOpenProcedure({
                    status,
                    submissionDeadline: null,
                });
                const input = buildEnrichInput(procedure, {
                    submissionDeadline: PAST_DEADLINE,
                });

                // Act
                const result = procedure.enrichMigratedBasicData(input, NOW);

                // Assert
                expectSuccessResult(result);
                expect(procedure.submissionDeadline).toEqual(PAST_DEADLINE);
                expect(procedure.status).toBe(status);
            },
        );
    });

    describe("failure", () => {
        it("rejects a procedure whose basic data is already enriched", () => {
            // Arrange
            const procedure = buildMigratedOpenProcedure({
                basicDataEnrichedAt: EARLIER,
            });
            const input = buildEnrichInput(procedure, {
                concessionName: "Enriched concession name",
            });

            // Act
            const result = procedure.enrichMigratedBasicData(input, NOW);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.migratedRecord.errors.notAwaitingEnrichment,
            );
            expect(procedure.basicDataEnrichedAt).toEqual(EARLIER);
        });

        it("rejects an open procedure created in the registry", () => {
            // Arrange
            const procedure = buildMigratedOpenProcedure({ isMigrated: false });
            const input = buildEnrichInput(procedure);

            // Act
            const result = procedure.enrichMigratedBasicData(input, NOW);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.migratedRecord.errors.notAwaitingEnrichment,
            );
            expect(procedure.basicDataEnrichedAt).toBeNull();
        });

        it("rejects a procedure migrated without a deadline when none is entered", () => {
            // Arrange
            const procedure = buildMigratedOpenProcedure({
                submissionDeadline: null,
            });
            const input = buildEnrichInput(procedure);

            // Act
            const result = procedure.enrichMigratedBasicData(input, NOW);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["submissionDeadline"]],
            });
            expect(result.error.issues).toContainEqual({
                path: ["submissionDeadline"],
                messageKeyword: validation.keywords.required,
            });
            expect(procedure.basicDataEnrichedAt).toBeNull();
        });

        it("rejects basic data missing a field the legacy data never captured", () => {
            // Arrange
            const procedure = buildMigratedOpenProcedure({
                estimatedValueEur: null,
            });
            const concessionName = procedure.concessionName;
            const input = buildEnrichInput(procedure, {
                concessionName: "Enriched concession name",
            });

            // Act
            const result = procedure.enrichMigratedBasicData(input, NOW);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["estimatedValueEur"]],
            });
            expect(procedure.concessionName).toBe(concessionName);
            expect(procedure.basicDataEnrichedAt).toBeNull();
        });
    });
});

describe("Procedure.ensureNotAwaitingEnrichment", () => {
    describe("success", () => {
        it("passes once a migrated open procedure has its basic data enriched", () => {
            // Arrange
            const procedure = buildMigratedOpenProcedure({
                basicDataEnrichedAt: EARLIER,
            });

            // Act
            const result = procedure.ensureNotAwaitingEnrichment();

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("rejects a migrated open procedure awaiting enrichment", () => {
            // Arrange
            const procedure = buildMigratedOpenProcedure();

            // Act
            const result = procedure.ensureNotAwaitingEnrichment();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.migratedRecord.errors.awaitingEnrichment,
            );
        });
    });
});

describe("Procedure actions while awaiting enrichment", () => {
    describe("success", () => {
        it("suspends a migrated procedure once its basic data is enriched", () => {
            // Arrange
            const procedure = buildMigratedOpenProcedure({
                basicDataEnrichedAt: EARLIER,
            });

            // Act
            const result = procedure.suspend({ suspendedAt: NOW });

            // Assert
            expectSuccessResult(result);
            expect(procedure.status).toBe(ProcedureStatus.Suspended);
        });
    });

    describe("failure", () => {
        it.each([
            {
                action: "createAmendment",
                status: ProcedureStatus.Open,
                act: (procedure: Procedure) => procedure.createAmendment(),
            },
            {
                action: "markCompleted",
                status: ProcedureStatus.Open,
                act: (procedure: Procedure) =>
                    procedure.markCompleted({ finishedAt: NOW }),
            },
            {
                action: "suspend",
                status: ProcedureStatus.Open,
                act: (procedure: Procedure) =>
                    procedure.suspend({ suspendedAt: NOW }),
            },
            {
                action: "terminate",
                status: ProcedureStatus.Open,
                act: (procedure: Procedure) =>
                    procedure.terminate({ finishedAt: NOW }),
            },
            {
                action: "createRepeat",
                status: ProcedureStatus.Open,
                act: (procedure: Procedure) => procedure.createRepeat(),
            },
            {
                action: "ensureOpen",
                status: ProcedureStatus.Open,
                act: (procedure: Procedure) => procedure.ensureOpen(),
            },
        ])("refuses $action", ({ status, act }) => {
            // Arrange
            const procedure = buildMigratedOpenProcedure({
                status,
                submissionDeadline: PAST_DEADLINE,
            });

            // Act
            const result = act(procedure);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.migratedRecord.errors.awaitingEnrichment,
            );
            expect(procedure.status).toBe(status);
        });
    });
});

describe("Procedure.updateDraftBasicData", () => {
    describe("success", () => {
        it("accepts the unchanged past deadline of an amendment", () => {
            // Arrange
            const amendment = buildDraftProcedure({
                amendmentOfProcedureId: "33333333-3333-7333-8333-333333333333",
                submissionDeadline: PAST_DEADLINE,
                originalSubmissionDeadline: PAST_DEADLINE,
            });
            const input = buildUpdateInput({
                cpvMain: cpvMainCode,
                submissionDeadline: new Date(PAST_DEADLINE),
            });

            // Act
            const result = amendment.updateDraftBasicData(input);

            // Assert
            expectSuccessResult(result);
            expect(amendment.cpvMain).toBe(cpvMainCode);
            expect(amendment.submissionDeadline).toEqual(PAST_DEADLINE);
        });

        it("trims the concession name and applies the provided fields", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const concessionName = "Updated concession project";
            const concessionSubjectType = ConcessionSubjectType.Services;
            const servicesSubTypes = [ServicesSubType.Business];
            const subjectShortDescription = "x".repeat(60);
            const geoLat = 42;
            const input = buildUpdateInput({
                concessionName: `  ${concessionName}  `,
                concessionSubjectType,
                servicesSubTypes,
                subjectShortDescription,
                geoLat,
            });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectSuccessResult(result);
            expect(procedure.concessionName).toBe(concessionName);
            expect(procedure.concessionSubjectType).toBe(concessionSubjectType);
            expect(procedure.servicesSubTypes).toEqual(servicesSubTypes);
            expect(procedure.subjectShortDescription).toBe(
                subjectShortDescription,
            );
            expect(procedure.geoLat).toBe(geoLat);
        });

        it("leaves existing fields unchanged when the input omits them", () => {
            // Arrange
            const cpvMain = cpvMainCode;
            const geoLat = 10;
            const procedure = buildDraftProcedure({ cpvMain, geoLat });
            const concessionName = "Another valid concession name";
            const input = buildUpdateInput({ concessionName });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectSuccessResult(result);
            expect(procedure.concessionName).toBe(concessionName);
            expect(procedure.cpvMain).toBe(cpvMain);
            expect(procedure.geoLat).toBe(geoLat);
        });

        it("applies distinct valid additional CPV codes", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const cpvAdditional = [cpvMainCode, cpvAdditionalCode];
            const input = buildUpdateInput({ cpvAdditional });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectSuccessResult(result);
            expect(procedure.cpvAdditional).toEqual(cpvAdditional);
        });

        it("applies a SOCIAL_SPECIFIC procedure type with an existing services social annex 3 sub type while construction sub types are provided", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                servicesSubTypes: [ServicesSubType.SocialAnnex3],
            });
            const constructionSubTypes = [ConstructionSubType.NewBuild];
            const procedureType = ProcedureType.SocialSpecific;
            const input = buildUpdateInput({
                constructionSubTypes,
                procedureType,
            });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectSuccessResult(result);
            expect(procedure.constructionSubTypes).toEqual(
                constructionSubTypes,
            );
            expect(procedure.procedureType).toBe(procedureType);
        });

        it("accepts the locked subject restated with its sub-types in another order", () => {
            // Arrange
            const concessionSubjectType = ConcessionSubjectType.Services;
            const procedure = buildDraftProcedure({
                isAboveEuropeanThreshold: true,
                concessionSubjectType,
                constructionSubTypes: [
                    ConstructionSubType.NewBuild,
                    ConstructionSubType.Reconstruction,
                ],
                servicesSubTypes: [
                    ServicesSubType.SocialAnnex3,
                    ServicesSubType.Business,
                ],
            });
            const constructionSubTypes = [
                ConstructionSubType.Reconstruction,
                ConstructionSubType.NewBuild,
            ];
            const servicesSubTypes = [
                ServicesSubType.Business,
                ServicesSubType.SocialAnnex3,
            ];
            const input = buildUpdateInput({
                concessionSubjectType,
                constructionSubTypes,
                servicesSubTypes,
            });

            // Act
            const result = procedure.updateDraftBasicData(input, {
                isSubjectLocked: true,
            });

            // Assert
            expectSuccessResult(result);
            expect(procedure.concessionSubjectType).toBe(concessionSubjectType);
            expect(procedure.constructionSubTypes).toEqual(
                constructionSubTypes,
            );
            expect(procedure.servicesSubTypes).toEqual(servicesSubTypes);
        });

        it("accepts every other field changing while the subject is locked", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                isAboveEuropeanThreshold: true,
                concessionSubjectType: ConcessionSubjectType.Services,
                servicesSubTypes: [ServicesSubType.SocialAnnex3],
            });
            const input = buildUpdateInput({
                concessionName: "Renamed concession",
                isSectorActivity: true,
                isReservedConcession: true,
                subjectShortDescription: "y".repeat(60),
                cpvMain: cpvMainCode,
                cpvAdditional: [cpvAdditionalCode],
                businessActivities: [
                    {
                        key: "019ee082-1de6-7000-a92b-01af505a2bb8",
                        description: "Retail",
                    },
                ],
                objectSettlement,
                objectMunicipality,
                objectNutsCode,
                objectShortDescription: "y".repeat(40),
                concessionTerritory: "z".repeat(20),
                hasAccessories: true,
                accessoriesDescription: "w".repeat(20),
                geoLat: 42,
                geoLng: 23,
                estimatedValueEur: 2_500_000,
                maxDurationMonths: 120,
                durationCanChangeByOffer: true,
                procedureType: ProcedureType.Open,
                submissionDeadline: FUTURE_DEADLINE,
                awardCriteria: [
                    { criterionName: "Price", relativeWeight: 100 },
                ],
                euFunded: true,
                euProjectInfo: "Programme 2021-2027",
            });

            // Act
            const result = procedure.updateDraftBasicData(input, {
                isSubjectLocked: true,
            });

            // Assert
            expectSuccessResult(result);
            expect(procedure.concessionName).toBe(input.concessionName);
            expect(procedure.isSectorActivity).toBe(input.isSectorActivity);
            expect(procedure.subjectShortDescription).toBe(
                input.subjectShortDescription,
            );
            expect(procedure.cpvMain).toBe(input.cpvMain);
            expect(procedure.concessionTerritory).toBe(
                input.concessionTerritory,
            );
            expect(procedure.estimatedValueEur).toBe(input.estimatedValueEur);
            expect(procedure.procedureType).toBe(input.procedureType);
            expect(procedure.submissionDeadline).toEqual(
                input.submissionDeadline,
            );
            expect(procedure.euProjectInfo).toBe(input.euProjectInfo);
        });

        it("changes the subject when no lock is given", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                isAboveEuropeanThreshold: true,
                concessionSubjectType: ConcessionSubjectType.Services,
                servicesSubTypes: [ServicesSubType.Business],
            });
            const concessionSubjectType = ConcessionSubjectType.Construction;
            const constructionSubTypes = [ConstructionSubType.NewBuild];
            const servicesSubTypes: ServicesSubType[] = [];
            const input = buildUpdateInput({
                concessionSubjectType,
                constructionSubTypes,
                servicesSubTypes,
            });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectSuccessResult(result);
            expect(procedure.concessionSubjectType).toBe(concessionSubjectType);
            expect(procedure.constructionSubTypes).toEqual(
                constructionSubTypes,
            );
            expect(procedure.servicesSubTypes).toEqual(servicesSubTypes);
        });
    });

    describe("failure", () => {
        it("rejects even the legacy subject type a migrated procedure was imported with", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                isMigrated: true,
                concessionSubjectType: ConcessionSubjectType.LegacyUseZk2018,
            });
            const input = buildUpdateInput({
                concessionSubjectType: ConcessionSubjectType.LegacyUseZk2018,
            });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionSubjectType"]],
            });
        });

        it("rejects an update when the procedure is not in draft status", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Open,
            });

            // Act
            const result = procedure.updateDraftBasicData(buildUpdateInput());

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });

        it("rejects a blank concession name", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({ concessionName: "   " });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionName"]],
            });
        });

        it("rejects an unknown concession subject type", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({
                concessionSubjectType: "BOGUS" as ConcessionSubjectType,
            });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionSubjectType"]],
            });
        });

        it("rejects choosing a legacy subject type on a migrated procedure that holds a current one", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                isMigrated: true,
                concessionSubjectType: ConcessionSubjectType.Services,
            });
            const input = buildUpdateInput({
                concessionSubjectType:
                    ConcessionSubjectType.LegacyConstructionZk2006,
            });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionSubjectType"]],
            });
            expect(procedure.concessionSubjectType).toBe(
                ConcessionSubjectType.Services,
            );
        });

        it("rejects a legacy subject type on a procedure that is not migrated", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({
                concessionSubjectType:
                    ConcessionSubjectType.LegacyConstructionZk2006,
            });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionSubjectType"]],
            });
        });

        it("rejects an unknown construction sub type", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({ constructionSubTypes: ["bogus"] });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["constructionSubTypes"]],
            });
        });

        it("rejects an unknown services sub type", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({ servicesSubTypes: ["bogus"] });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["servicesSubTypes"]],
            });
        });

        it("rejects a subject short description shorter than the minimum length", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({
                subjectShortDescription: "too short",
            });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["subjectShortDescription"]],
            });
        });

        it("rejects more additional CPV codes than allowed", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({
                cpvAdditional: cpvAdditionalCodes,
            });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["cpvAdditional"]],
            });
        });

        it("rejects an additional CPV code that is not a known nomenclature id", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({
                cpvAdditional: ["not-a-cpv-code"],
            });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["cpvAdditional"]],
            });
        });

        it("rejects duplicate additional CPV codes", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({
                cpvAdditional: [cpvAdditionalCode, cpvAdditionalCode],
            });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["cpvAdditional"]],
            });
        });

        it("rejects an additional CPV code equal to the main CPV code", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({
                cpvMain: cpvMainCode,
                cpvAdditional: [cpvMainCode],
            });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["cpvAdditional"]],
            });
        });

        it("rejects a business activity description exceeding the maximum length", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({
                businessActivities: [
                    {
                        key: "019ee082-1de6-7000-a92b-01af505a2bb8",
                        description: "x".repeat(StringType.Text1000 + 1),
                    },
                ],
            });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["businessActivities", "0", "description"]],
            });
        });

        it("rejects a duplicate key across business activity rows", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({
                businessActivities: [
                    {
                        key: "019ee082-1de6-7000-a92b-01af505a2bb8",
                        description: "Retail",
                    },
                    {
                        key: "019ee082-1de6-7000-a92b-01af505a2bb8",
                        description: "Storage",
                    },
                ],
            });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["businessActivities", "1", "key"]],
            });
        });

        it("rejects more business activities than the procedure can hold", () => {
            // Arrange
            const businessActivityLimit = 100;
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({
                businessActivities: Array.from(
                    { length: businessActivityLimit + 1 },
                    (_, index) => ({
                        key: String(index),
                        description: "Retail",
                    }),
                ),
            });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["businessActivities"]],
            });
        });

        it("rejects an object settlement that is not a known nomenclature id", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({
                objectSettlement: "unknown",
                objectMunicipality,
            });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["objectSettlement"]],
            });
        });

        it("rejects an object municipality that is not a known nomenclature id", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({ objectMunicipality: "unknown" });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["objectMunicipality"]],
            });
        });

        it("rejects an object NUTS code that is not a known nomenclature id", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({ objectNutsCode: "unknown" });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["objectNutsCode"]],
            });
        });

        it("rejects a settlement that does not belong to the given municipality", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({
                objectSettlement,
                objectMunicipality: otherMunicipality,
            });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["objectSettlement"]],
            });
        });

        it("rejects an object short description shorter than the minimum length", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({
                objectShortDescription: "short text",
            });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["objectShortDescription"]],
            });
        });

        it("rejects a concession territory shorter than the minimum length", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({ concessionTerritory: "short" });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionTerritory"]],
            });
        });

        it("rejects a missing accessories description when accessories are present", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({
                hasAccessories: true,
                accessoriesDescription: "",
            });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["accessoriesDescription"]],
            });
        });

        it("rejects an accessories description shorter than the minimum length", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({ accessoriesDescription: "short" });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["accessoriesDescription"]],
            });
        });

        it("rejects a latitude outside the valid range", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({ geoLat: 100 });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["geoLat"]],
            });
        });

        it("rejects a longitude outside the valid range", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({ geoLng: 200 });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["geoLng"]],
            });
        });

        it("rejects a negative estimated value", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({ estimatedValueEur: -1 });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["estimatedValueEur"]],
            });
        });

        it("rejects an estimated value with more than two decimal places", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({ estimatedValueEur: 10.125 });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["estimatedValueEur"]],
            });
        });

        it("rejects an estimated value above the storable maximum", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({
                estimatedValueEur: 100_000_000_000_000,
            });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["estimatedValueEur"]],
            });
        });

        it("rejects a maximum duration outside the valid range", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({ maxDurationMonths: 500 });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["maxDurationMonths"]],
            });
        });

        it("rejects a non-integer maximum duration", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({ maxDurationMonths: 12.5 });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["maxDurationMonths"]],
            });
        });

        it("rejects an unknown procedure type", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({
                procedureType: "BOGUS" as ProcedureType,
            });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedureType"]],
            });
        });

        it("rejects an amendment that keeps a deadline it changed once that deadline has passed", () => {
            // Arrange
            const changedDeadline = new Date("2026-01-01T00:00:00.000Z");
            const amendment = buildDraftProcedure({
                amendmentOfProcedureId: "33333333-3333-7333-8333-333333333333",
                submissionDeadline: changedDeadline,
                originalSubmissionDeadline: PAST_DEADLINE,
            });
            const input = buildUpdateInput({
                submissionDeadline: new Date(changedDeadline),
            });

            // Act
            const result = amendment.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["submissionDeadline"]],
            });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.submissionDeadlineMustBeFuture,
            );
        });

        it("rejects an amendment that moves its deadline into the past", () => {
            // Arrange
            const amendment = buildDraftProcedure({
                amendmentOfProcedureId: "33333333-3333-7333-8333-333333333333",
                submissionDeadline: PAST_DEADLINE,
                originalSubmissionDeadline: PAST_DEADLINE,
            });
            const input = buildUpdateInput({
                submissionDeadline: new Date("2026-01-01T00:00:00.000Z"),
            });

            // Act
            const result = amendment.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["submissionDeadline"]],
            });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.submissionDeadlineMustBeFuture,
            );
            expect(amendment.submissionDeadline).toEqual(PAST_DEADLINE);
        });

        it("rejects the unchanged past deadline of a draft that is not an amendment", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                submissionDeadline: PAST_DEADLINE,
            });
            const input = buildUpdateInput({
                submissionDeadline: new Date(PAST_DEADLINE),
            });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["submissionDeadline"]],
            });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.submissionDeadlineMustBeFuture,
            );
        });

        it("rejects a submission deadline that is not in the future", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({
                submissionDeadline: PAST_DEADLINE,
            });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["submissionDeadline"]],
            });
        });

        it("rejects award criteria whose weights do not sum to 100", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({
                awardCriteria: [{ criterionName: "Price", relativeWeight: 50 }],
            });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["awardCriteria"]],
            });
        });

        it("rejects award criteria with a blank criterion name", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({
                awardCriteria: [{ criterionName: "   ", relativeWeight: 100 }],
            });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["awardCriteria"]],
            });
        });

        it("rejects a SOCIAL_SPECIFIC procedure type without a social annex 3 sub type", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const input = buildUpdateInput({
                procedureType: ProcedureType.SocialSpecific,
                servicesSubTypes: [ServicesSubType.Business],
            });

            // Act
            const result = procedure.updateDraftBasicData(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedureType"]],
            });
        });

        it("rejects a changed concession subject type while the subject is locked", () => {
            // Arrange
            const concessionSubjectType = ConcessionSubjectType.Services;
            const procedure = buildDraftProcedure({
                isAboveEuropeanThreshold: true,
                concessionSubjectType,
                servicesSubTypes: [ServicesSubType.SocialAnnex3],
            });
            const input = buildUpdateInput({
                concessionSubjectType: ConcessionSubjectType.Construction,
            });

            // Act
            const result = procedure.updateDraftBasicData(input, {
                isSubjectLocked: true,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionSubjectType"]],
            });
            expect(result.error.issues).toContainEqual({
                path: ["concessionSubjectType"],
                messageKeyword:
                    keywords.procedures.errors.subjectLockedByOpeningNotice,
            });
            expect(procedure.concessionSubjectType).toBe(concessionSubjectType);
        });

        it("rejects a changed construction sub-types set while the subject is locked", () => {
            // Arrange
            const constructionSubTypes = [ConstructionSubType.NewBuild];
            const procedure = buildDraftProcedure({
                isAboveEuropeanThreshold: true,
                concessionSubjectType: ConcessionSubjectType.Construction,
                constructionSubTypes,
            });
            const input = buildUpdateInput({
                constructionSubTypes: [
                    ConstructionSubType.NewBuild,
                    ConstructionSubType.Reconstruction,
                ],
            });

            // Act
            const result = procedure.updateDraftBasicData(input, {
                isSubjectLocked: true,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["constructionSubTypes"]],
            });
            expect(result.error.issues).toContainEqual({
                path: ["constructionSubTypes"],
                messageKeyword:
                    keywords.procedures.errors.subjectLockedByOpeningNotice,
            });
            expect(procedure.constructionSubTypes).toEqual(
                constructionSubTypes,
            );
        });

        it("rejects a changed services sub-types set while the subject is locked", () => {
            // Arrange
            const servicesSubTypes = [
                ServicesSubType.SocialAnnex3,
                ServicesSubType.Business,
            ];
            const procedure = buildDraftProcedure({
                isAboveEuropeanThreshold: true,
                concessionSubjectType: ConcessionSubjectType.Services,
                servicesSubTypes,
            });
            const input = buildUpdateInput({
                servicesSubTypes: [ServicesSubType.SocialAnnex3],
            });

            // Act
            const result = procedure.updateDraftBasicData(input, {
                isSubjectLocked: true,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["servicesSubTypes"]],
            });
            expect(result.error.issues).toContainEqual({
                path: ["servicesSubTypes"],
                messageKeyword:
                    keywords.procedures.errors.subjectLockedByOpeningNotice,
            });
            expect(procedure.servicesSubTypes).toEqual(servicesSubTypes);
        });
    });
});

describe("Procedure.validateForPublication", () => {
    describe("success", () => {
        it("passes for a fully populated services concession draft", () => {
            // Arrange
            const procedure = new Procedure(buildCompleteProps());

            // Act
            const result = procedure.validateForPublication();

            // Assert
            expectSuccessResult(result);
        });

        it("passes for a complete amendment restating its original's past deadline", () => {
            // Arrange
            const amendment = new Procedure(
                buildCompleteProps({
                    amendmentOfProcedureId:
                        "33333333-3333-7333-8333-333333333333",
                    submissionDeadline: PAST_DEADLINE,
                    originalSubmissionDeadline: PAST_DEADLINE,
                }),
            );

            // Act
            const result = amendment.validateForPublication();

            // Assert
            expectSuccessResult(result);
        });

        it("passes for a construction concession with sub types and a territory", () => {
            // Arrange
            const procedure = new Procedure(
                buildCompleteProps({
                    concessionSubjectType: ConcessionSubjectType.Construction,
                    servicesSubTypes: [],
                    constructionSubTypes: [ConstructionSubType.NewBuild],
                    concessionTerritory: "x".repeat(25),
                }),
            );

            // Act
            const result = procedure.validateForPublication();

            // Assert
            expectSuccessResult(result);
        });

        it("passes for a SOCIAL_SPECIFIC procedure with a social annex 3 sub type", () => {
            // Arrange
            const procedure = new Procedure(
                buildCompleteProps({
                    concessionSubjectType: ConcessionSubjectType.Construction,
                    servicesSubTypes: [],
                    constructionSubTypes: [ConstructionSubType.SocialAnnex3],
                    concessionTerritory: "x".repeat(25),
                    procedureType: ProcedureType.SocialSpecific,
                }),
            );

            // Act
            const result = procedure.validateForPublication();

            // Assert
            expectSuccessResult(result);
        });

        it("passes when EU-funded with project info provided", () => {
            // Arrange
            const procedure = new Procedure(
                buildCompleteProps({
                    euFunded: true,
                    euProjectInfo: "EU cohesion project 2027",
                }),
            );

            // Act
            const result = procedure.validateForPublication();

            // Assert
            expectSuccessResult(result);
        });

        it("passes when accessories are present with a description", () => {
            // Arrange
            const procedure = new Procedure(
                buildCompleteProps({
                    hasAccessories: true,
                    accessoriesDescription: "x".repeat(25),
                }),
            );

            // Act
            const result = procedure.validateForPublication();

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("rejects a complete amendment whose changed deadline has since passed", () => {
            // Arrange
            const amendment = new Procedure(
                buildCompleteProps({
                    amendmentOfProcedureId:
                        "33333333-3333-7333-8333-333333333333",
                    submissionDeadline: new Date("2026-01-01T00:00:00.000Z"),
                    originalSubmissionDeadline: PAST_DEADLINE,
                }),
            );

            // Act
            const result = amendment.validateForPublication();

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["submissionDeadline"]],
            });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.submissionDeadlineMustBeFuture,
            );
        });

        it("rejects a complete draft whose stored deadline has passed", () => {
            // Arrange
            const procedure = new Procedure(
                buildCompleteProps({ submissionDeadline: PAST_DEADLINE }),
            );

            // Act
            const result = procedure.validateForPublication();

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["submissionDeadline"]],
            });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.submissionDeadlineMustBeFuture,
            );
        });

        it("rejects a complete draft that names no award criteria", () => {
            // Arrange
            const procedure = new Procedure(
                buildCompleteProps({ awardCriteria: [] }),
            );

            // Act
            const result = procedure.validateForPublication();

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["awardCriteria"]],
            });
        });

        it("rejects a default draft that is missing the required fields", () => {
            // Arrange
            const procedure = buildDraftProcedure();

            // Act
            const result = procedure.validateForPublication();

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [
                    ["concessionSubjectType"],
                    ["isSectorActivity"],
                    ["isReservedConcession"],
                    ["subjectShortDescription"],
                    ["cpvMain"],
                    ["objectSettlement"],
                    ["objectMunicipality"],
                    ["objectNutsCode"],
                    ["objectShortDescription"],
                    ["geoLat"],
                    ["geoLng"],
                    ["estimatedValueEur"],
                    ["maxDurationMonths"],
                    ["durationCanChangeByOffer"],
                    ["procedureType"],
                    ["submissionDeadline"],
                    ["awardCriteria"],
                    ["euFunded"],
                ],
            });
        });

        it("rejects a construction concession without construction sub types", () => {
            // Arrange
            const procedure = new Procedure(
                buildCompleteProps({
                    concessionSubjectType: ConcessionSubjectType.Construction,
                    servicesSubTypes: [],
                    constructionSubTypes: [],
                    concessionTerritory: "x".repeat(25),
                }),
            );

            // Act
            const result = procedure.validateForPublication();

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["constructionSubTypes"]],
            });
        });

        it("rejects a services concession without services sub types", () => {
            // Arrange
            const procedure = new Procedure(
                buildCompleteProps({ servicesSubTypes: [] }),
            );

            // Act
            const result = procedure.validateForPublication();

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["servicesSubTypes"]],
            });
        });

        it("rejects a construction concession without a concession territory", () => {
            // Arrange
            const procedure = new Procedure(
                buildCompleteProps({
                    concessionSubjectType: ConcessionSubjectType.Construction,
                    servicesSubTypes: [],
                    constructionSubTypes: [ConstructionSubType.NewBuild],
                    concessionTerritory: null,
                }),
            );

            // Act
            const result = procedure.validateForPublication();

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionTerritory"]],
            });
        });

        it("rejects a draft with accessories but no description", () => {
            // Arrange
            const procedure = new Procedure(
                buildCompleteProps({
                    hasAccessories: true,
                    accessoriesDescription: null,
                }),
            );

            // Act
            const result = procedure.validateForPublication();

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["accessoriesDescription"]],
            });
        });

        it("rejects an EU-funded draft without project info", () => {
            // Arrange
            const procedure = new Procedure(
                buildCompleteProps({
                    euFunded: true,
                    euProjectInfo: null,
                }),
            );

            // Act
            const result = procedure.validateForPublication();

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["euProjectInfo"]],
            });
        });

        it("rejects a SOCIAL_SPECIFIC procedure without a social annex 3 sub type", () => {
            // Arrange
            const procedure = new Procedure(
                buildCompleteProps({
                    concessionSubjectType: ConcessionSubjectType.Construction,
                    servicesSubTypes: [],
                    constructionSubTypes: [ConstructionSubType.NewBuild],
                    concessionTerritory: "x".repeat(25),
                    procedureType: ProcedureType.SocialSpecific,
                }),
            );

            // Act
            const result = procedure.validateForPublication();

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedureType"]],
            });
        });

        it("rejects a migrated procedure without the fields legacy data never captured", () => {
            // Arrange
            const procedure = new Procedure(
                buildCompleteProps({
                    isMigrated: true,
                    cpvMain: null,
                    estimatedValueEur: null,
                    maxDurationMonths: null,
                    durationCanChangeByOffer: null,
                    procedureType: null,
                    awardCriteria: null,
                    euFunded: null,
                    isSectorActivity: null,
                    isReservedConcession: null,
                }),
            );

            // Act
            const result = procedure.validateForPublication();

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [
                    ["isSectorActivity"],
                    ["isReservedConcession"],
                    ["cpvMain"],
                    ["estimatedValueEur"],
                    ["maxDurationMonths"],
                    ["durationCanChangeByOffer"],
                    ["procedureType"],
                    ["awardCriteria"],
                    ["euFunded"],
                ],
            });
        });

        it("rejects a legacy subject type on a migrated procedure", () => {
            // Arrange
            const procedure = new Procedure(
                buildCompleteProps({
                    isMigrated: true,
                    concessionSubjectType:
                        ConcessionSubjectType.LegacyUseZk2018,
                    servicesSubTypes: [],
                }),
            );

            // Act
            const result = procedure.validateForPublication();

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionSubjectType"]],
            });
        });

        it("rejects a fully populated procedure that is no longer in draft", () => {
            // Arrange
            const procedure = new Procedure(
                buildCompleteProps({
                    status: ProcedureStatus.PendingPublication,
                }),
            );

            // Act
            const result = procedure.validateForPublication();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

describe("Procedure.open", () => {
    const batchId = "77777777-7777-7777-8777-777777777777";

    describe("success", () => {
        it("opens a pending procedure and enters it in the registry file opened for it", () => {
            // Arrange
            const procedure = buildDraftProcedure(
                buildCompleteProps({
                    status: ProcedureStatus.PendingPublication,
                }),
            );

            // Act
            const result = procedure.open({ batchId });

            // Assert
            expectSuccessResult(result);
            expect(procedure.status).toBe(ProcedureStatus.Open);
            expect(procedure.batchId).toBe(batchId);
        });

        it("keeps the registry file a repeat procedure was created in", () => {
            // Arrange
            const procedure = buildDraftProcedure(
                buildCompleteProps({
                    status: ProcedureStatus.PendingPublication,
                    batchId,
                    repeatOfProcedureId: "019ee082-1de6-7000-a92b-01af505a2bb6",
                }),
            );

            // Act
            const result = procedure.open({ batchId: null });

            // Assert
            expectSuccessResult(result);
            expect(procedure.status).toBe(ProcedureStatus.Open);
            expect(procedure.batchId).toBe(batchId);
        });
    });

    describe("failure", () => {
        it("rejects a draft procedure that never entered publication", () => {
            // Arrange
            const procedure = buildDraftProcedure(buildCompleteProps());

            // Act
            const result = procedure.open({ batchId });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(procedure.status).toBe(ProcedureStatus.Draft);
            expect(procedure.batchId).toBeNull();
        });

        it("rejects opening a procedure without a registry file when none was opened for it", () => {
            // Arrange
            const procedure = buildDraftProcedure(
                buildCompleteProps({
                    status: ProcedureStatus.PendingPublication,
                }),
            );

            // Act
            const result = procedure.open({ batchId: null });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.publicationNumberSequenceMissing,
            );
            expect(procedure.status).toBe(ProcedureStatus.PendingPublication);
            expect(procedure.batchId).toBeNull();
        });

        it("rejects handing a registry file to a repeat that already belongs to one", () => {
            // Arrange
            const otherBatchId = "88888888-8888-7888-8888-888888888888";
            const procedure = buildDraftProcedure(
                buildCompleteProps({
                    status: ProcedureStatus.PendingPublication,
                    batchId,
                    repeatOfProcedureId: "019ee082-1de6-7000-a92b-01af505a2bb6",
                }),
            );

            // Act
            const result = procedure.open({ batchId: otherBatchId });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(procedure.status).toBe(ProcedureStatus.PendingPublication);
            expect(procedure.batchId).toBe(batchId);
        });

        it("rejects a repeated publication confirmation for an already open procedure", () => {
            // Arrange
            const procedure = buildDraftProcedure(
                buildCompleteProps({
                    status: ProcedureStatus.Open,
                    batchId,
                }),
            );

            // Act
            const result = procedure.open({ batchId: null });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(procedure.status).toBe(ProcedureStatus.Open);
        });

        it("rejects opening an amendment for submission", () => {
            // Arrange
            const amendment = buildDraftProcedure(
                buildCompleteProps({
                    status: ProcedureStatus.PendingPublication,
                    amendmentOfProcedureId:
                        "33333333-3333-7333-8333-333333333333",
                }),
            );

            // Act
            const result = amendment.open({ batchId });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(amendment.batchId).toBeNull();
        });
    });
});

describe("Procedure.beginPublication", () => {
    describe("success", () => {
        it("moves a fully populated draft procedure into pending publication", () => {
            // Arrange
            const procedure = buildDraftProcedure(buildCompleteProps());

            // Act
            const result = procedure.beginPublication();

            // Assert
            expectSuccessResult(result);
            expect(procedure.status).toBe(ProcedureStatus.PendingPublication);
        });

        it("moves a complete draft amendment into pending publication too (the original/amendment routing lives in the publish use cases)", () => {
            // Arrange
            const amendment = buildDraftProcedure(
                buildCompleteProps({
                    amendmentOfProcedureId:
                        "33333333-3333-7333-8333-333333333333",
                }),
            );

            // Act
            const result = amendment.beginPublication();

            // Assert — the transition itself is neutral; going live (a Lot ID)
            // is still gated by open(), which refuses amendments.
            expectSuccessResult(result);
            expect(amendment.status).toBe(ProcedureStatus.PendingPublication);
            expect(amendment.batchId).toBeNull();
        });
    });

    describe("failure", () => {
        it("rejects a procedure that is not in draft status", () => {
            // Arrange
            const procedure = buildDraftProcedure(
                buildCompleteProps({
                    status: ProcedureStatus.PendingPublication,
                }),
            );

            // Act
            const result = procedure.beginPublication();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(procedure.status).toBe(ProcedureStatus.PendingPublication);
        });

        it("rejects a draft that is missing the required fields", () => {
            // Arrange
            const procedure = buildDraftProcedure();

            // Act
            const result = procedure.beginPublication();

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(procedure.status).toBe(ProcedureStatus.Draft);
        });
    });
});

describe("Procedure.returnToDraft", () => {
    describe("success", () => {
        it("returns a procedure awaiting publication to draft", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.PendingPublication,
            });

            // Act
            const result = procedure.returnToDraft();

            // Assert
            expectSuccessResult(result);
            expect(procedure.status).toBe(ProcedureStatus.Draft);
        });

        it("leaves a procedure that never entered publication in draft", () => {
            // Arrange
            const procedure = buildDraftProcedure();

            // Act
            const result = procedure.returnToDraft();

            // Assert
            expectSuccessResult(result);
            expect(procedure.status).toBe(ProcedureStatus.Draft);
        });
    });

    describe("failure", () => {
        it("rejects a procedure whose submission is already open", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Open,
            });

            // Act
            const result = procedure.returnToDraft();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(procedure.status).toBe(ProcedureStatus.Open);
        });
    });
});

describe("Procedure.suspend", () => {
    describe("success", () => {
        it("suspends an open procedure", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Open,
            });

            // Act
            const result = procedure.suspend({ suspendedAt: NOW });

            // Assert
            expectSuccessResult(result);
            expect(procedure.status).toBe(ProcedureStatus.Suspended);
        });

        it("suspends an open procedure whose submission deadline has passed", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Open,
                submissionDeadline: PAST_DEADLINE,
            });

            // Act
            const result = procedure.suspend({ suspendedAt: NOW });

            // Assert
            expectSuccessResult(result);
            expect(procedure.status).toBe(ProcedureStatus.Suspended);
        });

        it("stamps the suspension date and clears an earlier resumption", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Open,
                resumptionAt: EARLIER,
            });

            // Act
            const result = procedure.suspend({ suspendedAt: NOW });

            // Assert
            expectSuccessResult(result);
            expect(procedure.suspendedAt).toBe(NOW);
            expect(procedure.resumptionAt).toBeNull();
        });
    });

    describe("failure", () => {
        it.each([
            ProcedureStatus.Draft,
            ProcedureStatus.PendingPublication,
            ProcedureStatus.Suspended,
            ProcedureStatus.Completed,
            ProcedureStatus.Terminated,
        ])("rejects a %s procedure", (status) => {
            // Arrange
            const procedure = buildDraftProcedure({ status });

            // Act
            const result = procedure.suspend({ suspendedAt: NOW });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .procedureSuspensionRequiresOpenStatus,
            );
            expect(procedure.status).toBe(status);
        });

        it("rejects an amendment even in a status the original could be suspended from", () => {
            // Arrange
            const amendmentOfProcedureId =
                "33333333-3333-7333-8333-333333333333";
            const amendment = buildDraftProcedure({
                amendmentOfProcedureId,
                status: ProcedureStatus.Open,
            });

            // Act
            const result = amendment.suspend({ suspendedAt: NOW });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.amendmentCannotBeSuspended,
            );
            expect(amendment.status).toBe(ProcedureStatus.Open);
        });
    });
});

describe("Procedure.resumeFromSuspension", () => {
    describe("success", () => {
        it("returns the procedure to open", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Suspended,
                suspendedAt: EARLIER,
            });

            // Act
            const result = procedure.resumeFromSuspension({
                resumptionAt: NOW,
            });

            // Assert
            expectSuccessResult(result);
            expect(procedure.status).toBe(ProcedureStatus.Open);
        });

        it("returns the procedure to open whether or not its submission deadline has passed", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Suspended,
                suspendedAt: EARLIER,
                submissionDeadline: PAST_DEADLINE,
            });

            // Act
            const result = procedure.resumeFromSuspension({
                resumptionAt: NOW,
            });

            // Assert
            expectSuccessResult(result);
            expect(procedure.status).toBe(ProcedureStatus.Open);
            expect(procedure.submissionDeadline).toEqual(PAST_DEADLINE);
        });

        it("stamps the resumption date and clears the suspension date", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Suspended,
                suspendedAt: EARLIER,
            });

            // Act
            const result = procedure.resumeFromSuspension({
                resumptionAt: NOW,
            });

            // Assert
            expectSuccessResult(result);
            expect(procedure.resumptionAt).toBe(NOW);
            expect(procedure.suspendedAt).toBeNull();
        });

        it("carries only the latest occurrence across a second suspension", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Open,
            });
            const laterSuspension = new Date("2026-09-01T08:00:00.000Z");
            const laterResumption = new Date("2026-09-10T08:00:00.000Z");

            // Act
            procedure.suspend({ suspendedAt: EARLIER });
            procedure.resumeFromSuspension({ resumptionAt: NOW });
            procedure.suspend({ suspendedAt: laterSuspension });
            const result = procedure.resumeFromSuspension({
                resumptionAt: laterResumption,
            });

            // Assert
            expectSuccessResult(result);
            expect(procedure.resumptionAt).toBe(laterResumption);
            expect(procedure.suspendedAt).toBeNull();
        });
    });

    describe("failure", () => {
        it.each([
            ProcedureStatus.Draft,
            ProcedureStatus.PendingPublication,
            ProcedureStatus.Open,
            ProcedureStatus.Completed,
            ProcedureStatus.Terminated,
        ])("rejects a %s procedure", (status) => {
            // Arrange
            const procedure = buildDraftProcedure({ status });

            // Act
            const result = procedure.resumeFromSuspension({
                resumptionAt: NOW,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.procedureResumeRequiresSuspension,
            );
            expect(procedure.status).toBe(status);
        });
    });
});

describe("Procedure.createAmendment", () => {
    describe("success", () => {
        it("clones an open procedure into a fresh draft amendment that points back at the original", () => {
            // Arrange
            const original = new Procedure(
                buildCompleteProps({
                    status: ProcedureStatus.Open,
                    batchId: "44444444-4444-7444-8444-444444444444",
                }),
            );

            // Act
            const result = original.createAmendment();

            // Assert
            expectSuccessResult(result);
            const { amendment } = result.value;
            expect(amendment.id).not.toBe(original.id);
            expect(amendment.amendmentOfProcedureId).toBe(original.id);
            expect(amendment.isAmendment).toBe(true);
            expect(amendment.status).toBe(ProcedureStatus.Draft);
            expect(amendment.batchId).toBeNull();
        });

        it("lets the amendment restate the original's deadline after it has passed", () => {
            // Arrange
            const original = new Procedure(
                buildCompleteProps({
                    status: ProcedureStatus.Open,
                    batchId: "44444444-4444-7444-8444-444444444444",
                    submissionDeadline: PAST_DEADLINE,
                }),
            );
            const createResult = original.createAmendment();
            expectSuccessResult(createResult);
            const { amendment } = createResult.value;

            // Act
            const result = amendment.updateDraftBasicData(
                buildUpdateInput({
                    cpvMain: cpvMainCode,
                    submissionDeadline: new Date(PAST_DEADLINE),
                }),
            );

            // Assert
            expectSuccessResult(result);
            expect(amendment.submissionDeadline).toEqual(PAST_DEADLINE);
        });

        it("keeps the amendment of a migrated procedure migrated", () => {
            // Arrange
            const original = new Procedure(
                buildCompleteProps({
                    isMigrated: true,
                    basicDataEnrichedAt: EARLIER,
                    status: ProcedureStatus.Open,
                    batchId: "44444444-4444-7444-8444-444444444444",
                }),
            );

            // Act
            const result = original.createAmendment();

            // Assert
            expectSuccessResult(result);
            expect(result.value.amendment.isMigrated).toBe(true);
        });

        it("keeps the legacy OJ S number on the amendment of a migrated procedure", () => {
            // Arrange
            const legacyOjsNumber = "2025/S 123-456789";
            const original = new Procedure(
                buildCompleteProps({
                    isMigrated: true,
                    basicDataEnrichedAt: EARLIER,
                    legacyOjsNumber,
                    status: ProcedureStatus.Open,
                    batchId: "44444444-4444-7444-8444-444444444444",
                }),
            );

            // Act
            const result = original.createAmendment();

            // Assert
            expectSuccessResult(result);
            expect(result.value.amendment.legacyOjsNumber).toBe(
                legacyOjsNumber,
            );
        });

        it("starts the amendment without the BGN original of the estimated value", () => {
            // Arrange
            const original = new Procedure(
                buildCompleteProps({
                    isMigrated: true,
                    basicDataEnrichedAt: EARLIER,
                    estimatedValueEur: 511_291.88,
                    estimatedValueBgn: 1_000_000,
                    status: ProcedureStatus.Open,
                    batchId: "44444444-4444-7444-8444-444444444444",
                }),
            );

            // Act
            const result = original.createAmendment();

            // Assert
            expectSuccessResult(result);
            expect(result.value.amendment.estimatedValueEur).toBe(
                original.estimatedValueEur,
            );
            expect(result.value.amendment.estimatedValueBgn).toBeNull();
        });

        // An inherited date would make a draft amendment answer the public
        // register's period filters for a suspension it never had.
        it("starts the amendment with no lifecycle dates", () => {
            // Arrange
            const original = new Procedure(
                buildCompleteProps({
                    status: ProcedureStatus.Suspended,
                    suspendedAt: EARLIER,
                    batchId: "44444444-4444-7444-8444-444444444444",
                }),
            );

            // Act
            const result = original.createAmendment();

            // Assert
            expectSuccessResult(result);
            const { amendment } = result.value;
            expect(amendment.finishedAt).toBeNull();
            expect(amendment.suspendedAt).toBeNull();
            expect(amendment.resumptionAt).toBeNull();
        });

        it("copies every business field verbatim from the original", () => {
            // Arrange
            const concessionName = "Amended concession project";
            const estimatedValueEur = 2_500_000;
            const awardCriteria = [
                { criterionName: "Price", relativeWeight: 100 },
            ];
            const original = new Procedure(
                buildCompleteProps({
                    status: ProcedureStatus.Open,
                    concessionName,
                    estimatedValueEur,
                    awardCriteria,
                }),
            );

            // Act
            const result = original.createAmendment();

            // Assert
            expectSuccessResult(result);
            const { amendment } = result.value;
            expect(amendment.concedentOrganizationId).toBe(
                original.concedentOrganizationId,
            );
            expect(amendment.concessionName).toBe(concessionName);
            expect(amendment.isAboveEuropeanThreshold).toBe(
                original.isAboveEuropeanThreshold,
            );
            expect(amendment.concessionSubjectType).toBe(
                original.concessionSubjectType,
            );
            expect(amendment.estimatedValueEur).toBe(estimatedValueEur);
            expect(amendment.awardCriteria).toEqual(awardCriteria);
        });

        it("copies the collection fields into independent arrays", () => {
            // Arrange
            const original = new Procedure(
                buildCompleteProps({
                    status: ProcedureStatus.Open,
                }),
            );

            // Act
            const result = original.createAmendment();

            // Assert
            expectSuccessResult(result);
            const { amendment } = result.value;
            expect(amendment.servicesSubTypes).toEqual(
                original.servicesSubTypes,
            );
            expect(amendment.servicesSubTypes).not.toBe(
                original.servicesSubTypes,
            );
            expect(amendment.awardCriteria).not.toBe(original.awardCriteria);
        });

        it("carries the joint concedents across", () => {
            // Arrange
            const jointConcedentOrganizationIds = [
                "22222222-2222-7222-8222-222222222222",
                "33333333-3333-7333-8333-333333333333",
            ];
            const original = new Procedure(
                buildCompleteProps({
                    status: ProcedureStatus.Open,
                    jointConcedents: toJointConcedents(
                        jointConcedentOrganizationIds,
                    ),
                }),
            );

            // Act
            const result = original.createAmendment();

            // Assert
            expectSuccessResult(result);
            const { amendment } = result.value;
            expect(amendment.jointConcedentOrganizationIds).toEqual(
                jointConcedentOrganizationIds,
            );
            expect(amendment.isJointProcedure).toBe(true);
        });

        it("clones a suspended procedure", () => {
            // Arrange
            const original = new Procedure(
                buildCompleteProps({
                    status: ProcedureStatus.Suspended,
                    suspendedAt: EARLIER,
                }),
            );

            // Act
            const result = original.createAmendment();

            // Assert
            expectSuccessResult(result);
            const { amendment } = result.value;
            expect(amendment.status).toBe(ProcedureStatus.Draft);
            expect(amendment.amendmentOfProcedureId).toBe(original.id);
        });

        it("clones an open procedure whose submission deadline has passed", () => {
            // Arrange
            const original = new Procedure(
                buildCompleteProps({
                    status: ProcedureStatus.Open,
                    submissionDeadline: PAST_DEADLINE,
                }),
            );

            // Act
            const result = original.createAmendment();

            // Assert
            expectSuccessResult(result);
            expect(result.value.amendment.submissionDeadline).toEqual(
                PAST_DEADLINE,
            );
        });
    });

    describe("failure", () => {
        it.each([
            ProcedureStatus.Draft,
            ProcedureStatus.PendingPublication,
            ProcedureStatus.Completed,
            ProcedureStatus.Terminated,
        ])("rejects creating an amendment of a %s procedure", (status) => {
            // Arrange
            const original = new Procedure(buildCompleteProps({ status }));

            // Act
            const result = original.createAmendment();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.amendmentRequiresLiveProcedure,
            );
        });
    });
});

describe("Procedure.applyAmendment", () => {
    const originalId = "019ee082-1de6-7000-a92b-01af505a2bb6";
    const amendmentId = "022ee082-1de6-7000-a92b-01af505a2bb6";
    const originalBatchId = "55555555-5555-7555-8555-555555555555";

    describe("success", () => {
        it("copies the amendment's edited business fields onto the original while keeping its identity and lifecycle", () => {
            // Arrange
            const editedConcessionName = "Edited amendment concession name";
            const editedEstimatedValueEur = 3_000_000;
            const original = new Procedure(
                buildCompleteProps({
                    id: originalId,
                    status: ProcedureStatus.Open,
                    batchId: originalBatchId,
                    concessionName: "Original concession name",
                    estimatedValueEur: 1_000_000,
                }),
            );
            const amendment = new Procedure(
                buildCompleteProps({
                    id: amendmentId,
                    status: ProcedureStatus.Draft,
                    amendmentOfProcedureId: originalId,
                    concessionName: editedConcessionName,
                    estimatedValueEur: editedEstimatedValueEur,
                }),
            );

            // Act
            const result = original.applyAmendment(amendment);

            // Assert
            expectSuccessResult(result);
            expect(original.concessionName).toBe(editedConcessionName);
            expect(original.estimatedValueEur).toBe(editedEstimatedValueEur);
            // Identity and lifecycle stay put.
            expect(original.id).toBe(originalId);
            expect(original.status).toBe(ProcedureStatus.Open);
            expect(original.batchId).toBe(originalBatchId);
            expect(original.amendmentOfProcedureId).toBeNull();
        });

        // Apply-back carries business data only. A draft amendment's empty dates
        // must not wipe the suspension the original is sitting in.
        it("leaves the original's lifecycle dates untouched", () => {
            // Arrange
            const original = new Procedure(
                buildCompleteProps({
                    id: originalId,
                    status: ProcedureStatus.Suspended,
                    suspendedAt: EARLIER,
                    batchId: originalBatchId,
                }),
            );
            const amendment = new Procedure(
                buildCompleteProps({
                    id: amendmentId,
                    status: ProcedureStatus.Draft,
                    amendmentOfProcedureId: originalId,
                }),
            );

            // Act
            const result = original.applyAmendment(amendment);

            // Assert
            expectSuccessResult(result);
            expect(original.suspendedAt).toBe(EARLIER);
        });

        it("copies the collection fields into independent arrays", () => {
            // Arrange
            const original = new Procedure(
                buildCompleteProps({
                    id: originalId,
                    status: ProcedureStatus.Open,
                    batchId: originalBatchId,
                }),
            );
            const amendment = new Procedure(
                buildCompleteProps({
                    id: amendmentId,
                    status: ProcedureStatus.Draft,
                    amendmentOfProcedureId: originalId,
                    servicesSubTypes: [ServicesSubType.Business],
                    awardCriteria: [
                        { criterionName: "Price", relativeWeight: 100 },
                    ],
                }),
            );

            // Act
            const result = original.applyAmendment(amendment);

            // Assert
            expectSuccessResult(result);
            expect(original.servicesSubTypes).toEqual(
                amendment.servicesSubTypes,
            );
            expect(original.servicesSubTypes).not.toBe(
                amendment.servicesSubTypes,
            );
            expect(original.awardCriteria).toEqual(amendment.awardCriteria);
            expect(original.awardCriteria).not.toBe(amendment.awardCriteria);
        });

        it("clears the original's award criteria when the amendment carries none", () => {
            // Arrange
            const original = new Procedure(
                buildCompleteProps({
                    id: originalId,
                    status: ProcedureStatus.Open,
                    awardCriteria: [
                        { criterionName: "Price", relativeWeight: 100 },
                    ],
                }),
            );
            const amendment = new Procedure(
                buildCompleteProps({
                    id: amendmentId,
                    status: ProcedureStatus.Draft,
                    amendmentOfProcedureId: originalId,
                    awardCriteria: null,
                }),
            );

            // Act
            const result = original.applyAmendment(amendment);

            // Assert
            expectSuccessResult(result);
            expect(original.awardCriteria).toBeNull();
        });
    });

    describe("failure", () => {
        it("rejects applying an amendment that does not belong to the original and leaves it unchanged", () => {
            // Arrange
            const originalConcessionName = "Original concession name";
            const original = new Procedure(
                buildCompleteProps({
                    id: originalId,
                    status: ProcedureStatus.Open,
                    concessionName: originalConcessionName,
                }),
            );
            const foreignAmendment = new Procedure(
                buildCompleteProps({
                    id: amendmentId,
                    status: ProcedureStatus.Draft,
                    amendmentOfProcedureId:
                        "033ee082-1de6-7000-a92b-01af505a2bb6",
                    concessionName: "Foreign amendment concession name",
                }),
            );

            // Act
            const result = original.applyAmendment(foreignAmendment);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(original.concessionName).toBe(originalConcessionName);
        });
    });
});

describe("Procedure.ensureDiscardableAmendment", () => {
    const originalId = "019ee082-1de6-7000-a92b-01af505a2bb6";
    const amendmentId = "022ee082-1de6-7000-a92b-01af505a2bb6";

    describe("success", () => {
        it("returns the original of a draft amendment", () => {
            // Arrange
            const amendment = buildDraftProcedure({
                id: amendmentId,
                status: ProcedureStatus.Draft,
                amendmentOfProcedureId: originalId,
            });

            // Act
            const result = amendment.ensureDiscardableAmendment();

            // Assert
            expectSuccessResult(result);
            expect(result.value.originalProcedureId).toBe(originalId);
        });
    });

    describe("failure", () => {
        it.each([
            ProcedureStatus.Draft,
            ProcedureStatus.PendingPublication,
            ProcedureStatus.Open,
            ProcedureStatus.Suspended,
            ProcedureStatus.Completed,
            ProcedureStatus.Terminated,
        ])("rejects a %s procedure that is not an amendment", (status) => {
            // Arrange
            const original = buildDraftProcedure({
                id: originalId,
                status,
                amendmentOfProcedureId: null,
            });

            // Act
            const result = original.ensureDiscardableAmendment();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.notAnAmendment,
            );
        });

        it.each([
            ProcedureStatus.PendingPublication,
            ProcedureStatus.Open,
            ProcedureStatus.Suspended,
            ProcedureStatus.Completed,
            ProcedureStatus.Terminated,
        ])("rejects an amendment left in %s status", (status) => {
            // Arrange
            const amendment = buildDraftProcedure({
                id: amendmentId,
                status,
                amendmentOfProcedureId: originalId,
            });

            // Act
            const result = amendment.ensureDiscardableAmendment();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.amendmentDiscardRequiresDraft,
            );
        });
    });
});

describe("Procedure.publicationOwningProcedureId", () => {
    describe("success", () => {
        it("returns its own id for a procedure that is not an amendment", () => {
            // Arrange
            const id = "019ee082-1de6-7000-a92b-01af505a2bb6";
            const procedure = buildDraftProcedure({
                id,
                amendmentOfProcedureId: null,
            });

            // Act
            const owningId = procedure.publicationOwningProcedureId;

            // Assert
            expect(owningId).toBe(id);
        });

        it("returns the original's id for an amendment", () => {
            // Arrange
            const originalId = "33333333-3333-7333-8333-333333333333";
            const amendment = buildDraftProcedure({
                id: "019ee082-1de6-7000-a92b-01af505a2bb6",
                amendmentOfProcedureId: originalId,
            });

            // Act
            const owningId = amendment.publicationOwningProcedureId;

            // Assert
            expect(owningId).toBe(originalId);
        });
    });
});

describe("Procedure.ensureTerminable", () => {
    describe("success", () => {
        it.each([ProcedureStatus.Open, ProcedureStatus.Suspended])(
            "allows a procedure in %s",
            (status) => {
                // Arrange
                const procedure = buildDraftProcedure({ status });

                // Act
                const result = procedure.ensureTerminable();

                // Assert
                expectSuccessResult(result);
            },
        );
    });

    describe("failure", () => {
        it.each([
            ProcedureStatus.Draft,
            ProcedureStatus.PendingPublication,
            ProcedureStatus.Completed,
            ProcedureStatus.Terminated,
        ])("rejects a procedure in %s", (status) => {
            // Arrange
            const procedure = buildDraftProcedure({ status });

            // Act
            const result = procedure.ensureTerminable();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.procedureNotTerminable,
            );
        });

        it("rejects an amendment that is otherwise in a terminable status", () => {
            // Arrange
            const amendment = buildDraftProcedure({
                status: ProcedureStatus.Open,
                amendmentOfProcedureId: "33333333-3333-7333-8333-333333333333",
            });

            // Act
            const result = amendment.ensureTerminable();

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.procedureNotTerminable,
            );
        });
    });
});

describe("Procedure.terminate", () => {
    describe("success", () => {
        it("moves an open procedure to Terminated", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Open,
            });

            // Act
            const result = procedure.terminate({ finishedAt: NOW });

            // Assert
            expectSuccessResult(result);
            expect(procedure.status).toBe(ProcedureStatus.Terminated);
        });

        it("clears the suspension date when terminating a suspended procedure", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Suspended,
                suspendedAt: EARLIER,
            });

            // Act
            const result = procedure.terminate({ finishedAt: NOW });

            // Assert
            expectSuccessResult(result);
            expect(procedure.status).toBe(ProcedureStatus.Terminated);
            expect(procedure.suspendedAt).toBeNull();
        });

        // The register filters terminated procedures on resumptionAt too, so an
        // ending that left one behind would keep answering resumed-period
        // searches with a procedure that is over.
        it("clears the resumption date of a procedure terminated after a resume", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Suspended,
                suspendedAt: EARLIER,
            });
            procedure.resumeFromSuspension({ resumptionAt: EARLIER });

            // Act
            const result = procedure.terminate({ finishedAt: NOW });

            // Assert
            expectSuccessResult(result);
            expect(procedure.resumptionAt).toBeNull();
        });

        it("stamps the finish date", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Open,
            });

            // Act
            const result = procedure.terminate({ finishedAt: NOW });

            // Assert
            expectSuccessResult(result);
            expect(procedure.finishedAt).toBe(NOW);
        });
    });

    describe("failure", () => {
        it("rejects a draft procedure and leaves its status unchanged", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Draft,
            });

            // Act
            const result = procedure.terminate({ finishedAt: NOW });

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.procedureNotTerminable,
            );
            expect(procedure.status).toBe(ProcedureStatus.Draft);
        });
    });
});

describe("Procedure.ensureDeletable", () => {
    describe("success", () => {
        it("allows a draft that is not an amendment", () => {
            // Arrange
            const procedure = buildDraftProcedure();

            // Act
            const result = procedure.ensureDeletable();

            // Assert
            expectSuccessResult(result);
        });

        it("allows a repeat draft, which has no amendment of its own", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                repeatOfProcedureId: "019ee082-1de6-7000-a92b-01af505a2bb9",
            });

            // Act
            const result = procedure.ensureDeletable();

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("refuses a procedure that is not a draft", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Open,
            });

            // Act
            const result = procedure.ensureDeletable();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.notInDraftStatus,
            );
        });

        it("refuses an amendment", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                amendmentOfProcedureId: "019ee082-1de6-7000-a92b-01af505a2bba",
            });

            // Act
            const result = procedure.ensureDeletable();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.amendmentCannotBeDeleted,
            );
        });
    });
});

describe("Procedure.delete", () => {
    describe("success", () => {
        it("soft-deletes a draft", () => {
            // Arrange
            const procedure = buildDraftProcedure();
            const deletedAt = new Date("2026-08-15T10:00:00.000Z");

            // Act
            const result = procedure.delete({ deletedAt });

            // Assert
            expectSuccessResult(result);
            expect(procedure.status).toBe(ProcedureStatus.Deleted);
            expect(procedure.deletedAt).toEqual(deletedAt);
        });
    });

    describe("failure", () => {
        it("refuses an amendment, leaving it undeleted", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                amendmentOfProcedureId: "019ee082-1de6-7000-a92b-01af505a2bba",
            });
            const deletedAt = new Date("2026-08-15T10:00:00.000Z");

            // Act
            const result = procedure.delete({ deletedAt });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(procedure.status).toBe(ProcedureStatus.Draft);
            expect(procedure.deletedAt).toBeNull();
        });
    });
});

describe("Procedure.createRepeat", () => {
    describe("success", () => {
        it("copies the concession identity as a new draft that continues the terminated procedure's registry file", () => {
            // Arrange
            const id = "019ee082-1de6-7000-a92b-01af505a2bb6";
            const concessionName = "Repeatable concession name";
            const batchId = "66666666-6666-7666-8666-666666666666";
            const concedentOrganizationId =
                "11111111-1111-7111-8111-111111111111";
            const procedure = buildDraftProcedure({
                id,
                status: ProcedureStatus.Open,
                concedentOrganizationId,
                concessionName,
                isAboveEuropeanThreshold: true,
                batchId,
            });

            // Act
            const result = procedure.createRepeat();

            // Assert
            expectSuccessResult(result);
            const { repeatProcedure } = result.value;
            expect(repeatProcedure.id).not.toBe(id);
            expect(repeatProcedure.status).toBe(ProcedureStatus.Draft);
            expect(repeatProcedure.concessionName).toBe(concessionName);
            expect(repeatProcedure.isAboveEuropeanThreshold).toBe(true);
            expect(repeatProcedure.concedentOrganizationId).toBe(
                concedentOrganizationId,
            );
            expect(repeatProcedure.amendmentOfProcedureId).toBeNull();
            expect(repeatProcedure.batchId).toBe(batchId);
            expect(repeatProcedure.repeatOfProcedureId).toBe(id);
            expect(repeatProcedure.isRepeat).toBe(true);
            expect(procedure.isRepeat).toBe(false);
        });

        it("starts the repeat of a migrated procedure as not migrated and with no legacy OJ S number", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                isMigrated: true,
                basicDataEnrichedAt: EARLIER,
                legacyOjsNumber: "2025/S 123-456789",
                status: ProcedureStatus.Open,
                batchId: "66666666-6666-7666-8666-666666666666",
            });

            // Act
            const result = procedure.createRepeat();

            // Assert
            expectSuccessResult(result);
            expect(result.value.repeatProcedure.isMigrated).toBe(false);
            expect(result.value.repeatProcedure.legacyOjsNumber).toBeNull();
        });

        it("starts the repeat without the BGN original of the estimated value", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                isMigrated: true,
                basicDataEnrichedAt: EARLIER,
                estimatedValueEur: 511_291.88,
                estimatedValueBgn: 1_000_000,
                status: ProcedureStatus.Open,
                batchId: "66666666-6666-7666-8666-666666666666",
            });

            // Act
            const result = procedure.createRepeat();

            // Assert
            expectSuccessResult(result);
            expect(result.value.repeatProcedure.estimatedValueEur).toBe(
                procedure.estimatedValueEur,
            );
            expect(result.value.repeatProcedure.estimatedValueBgn).toBeNull();
        });

        it("copies the basic data of the terminated procedure", () => {
            // Arrange
            const businessActivities = [
                {
                    key: "019ee082-1de6-7000-a92b-01af505a2bc1",
                    description: "Parking",
                },
            ];
            const awardCriteria = [
                { criterionName: "Price", relativeWeight: 100 },
            ];
            const procedure = new Procedure(
                buildCompleteProps({
                    status: ProcedureStatus.Open,
                    batchId: "66666666-6666-7666-8666-666666666666",
                    cpvAdditional: [cpvAdditionalCode],
                    businessActivities,
                    concessionTerritory: "Territory description",
                    hasAccessories: true,
                    accessoriesDescription: "x".repeat(40),
                    awardCriteria,
                    euFunded: true,
                    euProjectInfo: "Project info",
                }),
            );

            // Act
            const result = procedure.createRepeat();

            // Assert
            expectSuccessResult(result);
            const { repeatProcedure } = result.value;
            expect(repeatProcedure.concessionSubjectType).toBe(
                procedure.concessionSubjectType,
            );
            expect(repeatProcedure.servicesSubTypes).toEqual(
                procedure.servicesSubTypes,
            );
            expect(repeatProcedure.isSectorActivity).toBe(
                procedure.isSectorActivity,
            );
            expect(repeatProcedure.isReservedConcession).toBe(
                procedure.isReservedConcession,
            );
            expect(repeatProcedure.subjectShortDescription).toBe(
                procedure.subjectShortDescription,
            );
            expect(repeatProcedure.cpvMain).toBe(procedure.cpvMain);
            expect(repeatProcedure.cpvAdditional).toEqual([cpvAdditionalCode]);
            expect(repeatProcedure.businessActivities).toEqual(
                businessActivities,
            );
            expect(repeatProcedure.objectSettlement).toBe(objectSettlement);
            expect(repeatProcedure.objectMunicipality).toBe(objectMunicipality);
            expect(repeatProcedure.objectNutsCode).toBe(objectNutsCode);
            expect(repeatProcedure.objectShortDescription).toBe(
                procedure.objectShortDescription,
            );
            expect(repeatProcedure.concessionTerritory).toBe(
                "Territory description",
            );
            expect(repeatProcedure.hasAccessories).toBe(true);
            expect(repeatProcedure.accessoriesDescription).toBe(
                procedure.accessoriesDescription,
            );
            expect(repeatProcedure.geoLat).toBe(procedure.geoLat);
            expect(repeatProcedure.geoLng).toBe(procedure.geoLng);
            expect(repeatProcedure.estimatedValueEur).toBe(
                procedure.estimatedValueEur,
            );
            expect(repeatProcedure.maxDurationMonths).toBe(
                procedure.maxDurationMonths,
            );
            expect(repeatProcedure.durationCanChangeByOffer).toBe(
                procedure.durationCanChangeByOffer,
            );
            expect(repeatProcedure.procedureType).toBe(procedure.procedureType);
            expect(repeatProcedure.awardCriteria).toEqual(awardCriteria);
            expect(repeatProcedure.euFunded).toBe(true);
            expect(repeatProcedure.euProjectInfo).toBe("Project info");
        });

        it("copies the collection fields into independent arrays", () => {
            // Arrange
            const procedure = new Procedure(
                buildCompleteProps({
                    status: ProcedureStatus.Open,
                    batchId: "66666666-6666-7666-8666-666666666666",
                    cpvAdditional: [cpvAdditionalCode],
                    businessActivities: [
                        {
                            key: "019ee082-1de6-7000-a92b-01af505a2bc1",
                            description: "Parking",
                        },
                    ],
                }),
            );

            // Act
            const result = procedure.createRepeat();

            // Assert
            expectSuccessResult(result);
            const { repeatProcedure } = result.value;
            expect(repeatProcedure.servicesSubTypes).not.toBe(
                procedure.servicesSubTypes,
            );
            expect(repeatProcedure.cpvAdditional).not.toBe(
                procedure.cpvAdditional,
            );
            expect(repeatProcedure.businessActivities).not.toBe(
                procedure.businessActivities,
            );
            expect(repeatProcedure.awardCriteria).not.toBe(
                procedure.awardCriteria,
            );
        });

        // The repeat runs under the same conditions except the deadlines, and a
        // deadline in the past is rejected by every basic-data save, so the
        // concedent sets a new one instead of inheriting a stale one.
        it("leaves the submission deadline empty on the repeat", () => {
            // Arrange
            const procedure = new Procedure(
                buildCompleteProps({
                    status: ProcedureStatus.Open,
                    batchId: "66666666-6666-7666-8666-666666666666",
                    submissionDeadline: PAST_DEADLINE,
                }),
            );

            // Act
            const result = procedure.createRepeat();

            // Assert
            expectSuccessResult(result);
            expect(result.value.repeatProcedure.submissionDeadline).toBeNull();
        });

        // The repeat is a fresh draft: inheriting the suspension it was branched
        // from would both misreport it publicly and break the CHECK on insert.
        it("starts the repeat with no lifecycle dates", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Suspended,
                suspendedAt: EARLIER,
                batchId: "66666666-6666-7666-8666-666666666666",
            });

            // Act
            const result = procedure.createRepeat();

            // Assert
            expectSuccessResult(result);
            const { repeatProcedure } = result.value;
            expect(repeatProcedure.finishedAt).toBeNull();
            expect(repeatProcedure.suspendedAt).toBeNull();
            expect(repeatProcedure.resumptionAt).toBeNull();
        });

        it("anchors the repeat of a repeat to the procedure it directly repeats", () => {
            // Arrange
            const firstProcedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
            const repeatProcedureId = "019ee082-1de6-7000-a92b-01af505a2bb7";
            const batchId = "66666666-6666-7666-8666-666666666666";
            const repeatProcedure = buildDraftProcedure({
                id: repeatProcedureId,
                status: ProcedureStatus.Open,
                batchId,
                repeatOfProcedureId: firstProcedureId,
            });

            // Act
            const result = repeatProcedure.createRepeat();

            // Assert
            expectSuccessResult(result);
            const secondRepeat = result.value.repeatProcedure;
            expect(secondRepeat.repeatOfProcedureId).toBe(repeatProcedureId);
            expect(secondRepeat.batchId).toBe(batchId);
        });

        // The inherited number already carries grantor digit 3, so a repeat that
        // dropped the joint concedents would present itself as a plain municipal
        // or state procedure under a joint Lot ID.
        it("carries the joint concedents across with the registry file number", () => {
            // Arrange
            const jointConcedentOrganizationIds = [
                "22222222-2222-7222-8222-222222222222",
                "33333333-3333-7333-8333-333333333333",
            ];
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Open,
                batchId: "66666666-6666-7666-8666-666666666666",
                jointConcedents: toJointConcedents(
                    jointConcedentOrganizationIds,
                ),
            });

            // Act
            const result = procedure.createRepeat();

            // Assert
            expectSuccessResult(result);
            const { repeatProcedure } = result.value;
            expect(repeatProcedure.jointConcedentOrganizationIds).toEqual(
                jointConcedentOrganizationIds,
            );
            expect(repeatProcedure.isJointProcedure).toBe(true);
        });
    });

    describe("failure", () => {
        it("rejects a terminated procedure that has no registry file to continue", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Open,
                batchId: null,
            });

            // Act
            const result = procedure.createRepeat();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.publicationNumberSequenceMissing,
            );
        });

        it("rejects a procedure that has already been terminated", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Terminated,
            });

            // Act
            const result = procedure.createRepeat();

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.procedureNotTerminable,
            );
        });
    });
});

describe("Procedure.ensureOpen", () => {
    describe("success", () => {
        it("allows an open procedure whose submission deadline is still ahead", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Open,
                submissionDeadline: FUTURE_DEADLINE,
            });

            // Act
            const result = procedure.ensureOpen();

            // Assert
            expectSuccessResult(result);
        });

        it("allows an open procedure whose submission deadline has passed", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Open,
                submissionDeadline: PAST_DEADLINE,
            });

            // Act
            const result = procedure.ensureOpen();

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it.each([
            ProcedureStatus.Draft,
            ProcedureStatus.PendingPublication,
            ProcedureStatus.Suspended,
            ProcedureStatus.Completed,
            ProcedureStatus.Terminated,
            ProcedureStatus.Deleted,
        ])("rejects a %s procedure", (status) => {
            // Arrange
            const procedure = buildDraftProcedure({ status });

            // Act
            const result = procedure.ensureOpen();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .concessionaireSelectionRequiresOpenProcedure,
            );
        });

        it("rejects an amendment that is otherwise open", () => {
            // Arrange
            const amendment = buildDraftProcedure({
                status: ProcedureStatus.Open,
                amendmentOfProcedureId: "33333333-3333-7333-8333-333333333333",
            });

            // Act
            const result = amendment.ensureOpen();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors
                    .concessionaireSelectionRequiresOpenProcedure,
            );
        });
    });
});

describe("Procedure.markCompleted", () => {
    describe("success", () => {
        it("moves an open procedure to Completed and emits ProcedureCompletedEvent", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Open,
            });

            // Act
            const result = procedure.markCompleted({ finishedAt: NOW });

            // Assert
            expectSuccessResult(result);
            expect(procedure.status).toBe(ProcedureStatus.Completed);
            expect(result.value.domainEvents).toEqual([
                ProcedureCompletedEvent.create({ procedureId: procedure.id }),
            ]);
        });

        it("stamps the finish date", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Open,
            });

            // Act
            const result = procedure.markCompleted({ finishedAt: NOW });

            // Assert
            expectSuccessResult(result);
            expect(procedure.finishedAt).toBe(NOW);
        });

        // Completed is a public status the register filters on resumptionAt too,
        // so a procedure that completed after a resume must stop answering
        // resumed-period searches.
        it("completes an open procedure before its submission deadline has passed", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Open,
                submissionDeadline: FUTURE_DEADLINE,
            });

            // Act
            const result = procedure.markCompleted({ finishedAt: NOW });

            // Assert
            expectSuccessResult(result);
            expect(procedure.status).toBe(ProcedureStatus.Completed);
        });

        it("completes an open procedure after its submission deadline has passed", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Open,
                submissionDeadline: PAST_DEADLINE,
            });

            // Act
            const result = procedure.markCompleted({ finishedAt: NOW });

            // Assert
            expectSuccessResult(result);
            expect(procedure.status).toBe(ProcedureStatus.Completed);
        });

        it("clears the resumption date of a procedure completed after a resume", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Suspended,
                suspendedAt: EARLIER,
            });
            procedure.resumeFromSuspension({ resumptionAt: EARLIER });

            // Act
            const result = procedure.markCompleted({ finishedAt: NOW });

            // Assert
            expectSuccessResult(result);
            expect(procedure.resumptionAt).toBeNull();
        });
    });

    describe("failure", () => {
        it.each([
            ProcedureStatus.Draft,
            ProcedureStatus.PendingPublication,
            ProcedureStatus.Suspended,
            ProcedureStatus.Completed,
            ProcedureStatus.Terminated,
        ])(
            "rejects a %s procedure and leaves its status unchanged",
            (status) => {
                // Arrange
                const procedure = buildDraftProcedure({ status });

                // Act
                const result = procedure.markCompleted({ finishedAt: NOW });

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
                expect(result.error.messageKeyword).toBe(
                    keywords.procedures.errors.invalidStatusTransition,
                );
                expect(procedure.status).toBe(status);
            },
        );

        it("rejects an amendment that is otherwise open", () => {
            // Arrange
            const amendment = buildDraftProcedure({
                status: ProcedureStatus.Open,
                amendmentOfProcedureId: "33333333-3333-7333-8333-333333333333",
            });

            // Act
            const result = amendment.markCompleted({ finishedAt: NOW });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(amendment.status).toBe(ProcedureStatus.Open);
        });
    });
});

describe("Procedure concedent names", () => {
    const firstPartnerId = "22222222-2222-7222-8222-222222222222";
    const secondPartnerId = "33333333-3333-7333-8333-333333333333";
    const partners = toJointConcedents([firstPartnerId, secondPartnerId]);

    describe("success", () => {
        it("stores the given concedent and partner names, trimmed, at creation", () => {
            // Arrange
            const input = buildCreateInput({
                concedentName: "  Кмет на община Бургас  ",
                jointConcedents: [
                    {
                        organizationId: firstPartnerId,
                        concedentName: " Министър на туризма ",
                    },
                ],
            });

            // Act
            const result = Procedure.create(input);

            // Assert
            expectSuccessResult(result);
            const { procedure } = result.value;
            expect(procedure.concedentName).toBe("Кмет на община Бургас");
            expect(procedure.jointConcedents).toEqual([
                {
                    organizationId: firstPartnerId,
                    concedentName: "Министър на туризма",
                },
            ]);
        });

        it("copies the names onto an amendment", () => {
            // Arrange
            const original = new Procedure(
                buildCompleteProps({
                    status: ProcedureStatus.Open,
                    concedentName: "Кмет на община Бургас",
                    jointConcedents: partners,
                }),
            );

            // Act
            const result = original.createAmendment();

            // Assert
            expectSuccessResult(result);
            const { amendment } = result.value;
            expect(amendment.concedentName).toBe("Кмет на община Бургас");
            expect(amendment.jointConcedents).toEqual(partners);
            expect(amendment.jointConcedents).not.toBe(
                original.jointConcedents,
            );
        });

        it("copies the names onto a repeat procedure", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                status: ProcedureStatus.Open,
                batchId: "66666666-6666-7666-8666-666666666666",
                concedentName: "Кмет на община Бургас",
                jointConcedents: partners,
            });

            // Act
            const result = procedure.createRepeat();

            // Assert
            expectSuccessResult(result);
            const { repeatProcedure } = result.value;
            expect(repeatProcedure.concedentName).toBe("Кмет на община Бургас");
            expect(repeatProcedure.jointConcedents).toEqual(partners);
        });

        it("renames the concedent and a partner in the basic data of a draft", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                jointConcedents: partners,
            });

            // Act
            const result = procedure.updateDraftBasicData(
                buildUpdateInput({
                    concedentName: " Кмет на община Созопол ",
                    jointConcedentNames: [
                        {
                            organizationId: secondPartnerId,
                            concedentName: "Нов",
                        },
                        partners[0],
                    ],
                }),
            );

            // Assert
            expectSuccessResult(result);
            expect(procedure.concedentName).toBe("Кмет на община Созопол");
            expect(procedure.jointConcedents).toEqual([
                partners[0],
                { organizationId: secondPartnerId, concedentName: "Нов" },
            ]);
        });

        it("keeps the names when a draft save does not state them", () => {
            // Arrange
            const procedure = buildDraftProcedure({
                concedentName: "Кмет на община Бургас",
                jointConcedents: partners,
            });

            // Act
            const result = procedure.updateDraftBasicData(buildUpdateInput());

            // Assert
            expectSuccessResult(result);
            expect(procedure.concedentName).toBe("Кмет на община Бургас");
            expect(procedure.jointConcedents).toEqual(partners);
        });

        it("accepts a blank concedent name on a draft save", () => {
            // Arrange
            const procedure = buildDraftProcedure();

            // Act
            const result = procedure.updateDraftBasicData(
                buildUpdateInput({ concedentName: "" }),
            );

            // Assert
            expectSuccessResult(result);
            expect(procedure.concedentName).toBe("");
        });

        it("applies an amendment's concedent and partner names back onto the original", () => {
            // Arrange
            const originalId = "019ee082-1de6-7000-a92b-01af505a2bb6";
            const original = new Procedure(
                buildCompleteProps({
                    id: originalId,
                    status: ProcedureStatus.Open,
                    concedentName: "Кмет на община Бургас",
                    jointConcedents: partners,
                }),
            );
            const renamedPartners = [
                partners[0],
                { organizationId: secondPartnerId, concedentName: "Нов" },
            ];
            const amendment = new Procedure(
                buildCompleteProps({
                    id: "022ee082-1de6-7000-a92b-01af505a2bb6",
                    amendmentOfProcedureId: originalId,
                    concedentName: "Кмет на община Созопол",
                    jointConcedents: renamedPartners,
                }),
            );

            // Act
            const result = original.applyAmendment(amendment);

            // Assert
            expectSuccessResult(result);
            expect(original.concedentName).toBe("Кмет на община Созопол");
            expect(original.jointConcedents).toEqual(renamedPartners);
        });
    });

    describe("failure", () => {
        it.each([
            { label: "blank", concedentName: "   " },
            { label: "too long", concedentName: "x".repeat(101) },
        ])(
            "refuses publication with a $label concedent name",
            ({ concedentName }) => {
                // Arrange
                const procedure = new Procedure(
                    buildCompleteProps({ concedentName }),
                );

                // Act
                const result = procedure.validateForPublication();

                // Assert
                expectFailureResult(result, {
                    kind: failureKind.validation,
                    issuePaths: [["concedentName"]],
                });
            },
        );

        it("refuses publication with a blank partner name", () => {
            // Arrange
            const procedure = new Procedure(
                buildCompleteProps({
                    jointConcedents: [
                        partners[0],
                        { organizationId: secondPartnerId, concedentName: "" },
                    ],
                }),
            );

            // Act
            const result = procedure.validateForPublication();

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["jointConcedentNames", "1", "concedentName"]],
            });
        });

        it("refuses a too-long concedent name on a draft save", () => {
            // Arrange
            const procedure = buildDraftProcedure();

            // Act
            const result = procedure.updateDraftBasicData(
                buildUpdateInput({ concedentName: "x".repeat(101) }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concedentName"]],
            });
        });

        it.each([
            {
                label: "an unknown partner",
                names: [
                    partners[0],
                    {
                        organizationId: "44444444-4444-7444-8444-444444444444",
                        concedentName: "Чужд",
                    },
                ],
            },
            { label: "a missing partner", names: [partners[0]] },
            {
                label: "a partner named twice",
                names: [partners[0], partners[0]],
            },
        ])("refuses a save naming $label", ({ names }) => {
            // Arrange
            const procedure = buildDraftProcedure({
                jointConcedents: partners,
            });

            // Act
            const result = procedure.updateDraftBasicData(
                buildUpdateInput({ jointConcedentNames: names }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["jointConcedentNames"]],
            });
            expect(procedure.jointConcedents).toEqual(partners);
        });
    });
});
