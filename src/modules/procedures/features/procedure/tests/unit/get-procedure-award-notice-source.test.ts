import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

// Both reads are stubbed: the use case's own job is the shape of the DTO and
// which publication it reads the previous notice from, not the queries. The
// selection decision is no longer among them — the award decision moved onto the
// concession, so the DTO neither reads nor exposes it
// (docs/adr/0013-concession-amendment-publication-forms.md).
import { ConcessionNoticeRegime } from "@/building-blocks/domain/concession-notice-regime";
import { createUuid } from "@/building-blocks/domain/ids";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import {
    BgPublicationFormKey,
    TedPublicationFormKey,
} from "@/building-blocks/publication-forms-shared";
import { expectSuccessResult } from "@/tests/default-assertions";
import { ProcedurePublicationKind } from "../../../procedure-publication/domain/procedure-publication-kind";
import { procedurePublicationReadOnlyRepository } from "../../../procedure-publication/infrastructure/procedure-publication-read-only-repository";
import { getProcedureAwardNoticeSource } from "../../application/get-procedure-award-notice-source/get-procedure-award-notice-source";
import { ConcessionSubjectType } from "../../domain/concession-subject-type";
import { ConstructionSubType } from "../../domain/construction-sub-type";
import { Procedure } from "../../domain/procedure";
import { ProcedureType } from "../../domain/procedure-type";
import { procedureRepository } from "../../infrastructure/procedure-repository";

const procedureId = createUuid();
const concedentOrganizationId = createUuid();
const cpvMain = "45000000";
const cpvAdditional = ["34928480", "45233140"];
const estimatedValueEur = 1_500_000;
const awardCriteria = [
    { criterionName: "Highest concession fee", relativeWeight: 60 },
    { criterionName: "Investment programme", relativeWeight: 40 },
];

// Every field the concession itself has a column for. The complement rule the
// DTO enforces is that none of these may appear on it — a field with two
// possible sources is exactly what the rule forbids.
const concessionOwnedFieldNames = [
    "concessionName",
    "isAboveEuropeanThreshold",
    "concessionSubjectType",
    "constructionSubTypes",
    "servicesSubTypes",
    "subjectShortDescription",
    "placesOfPerformance",
    "objectShortDescription",
    "concessionTerritory",
    "geoLat",
    "geoLng",
    "concessionaireName",
    "concessionaireRegistrationData",
    "concessionaireNationality",
    "concessionaireIsGroup",
    "concessionaireGroupMembers",
    "concessionaireGroupRepresentative",
    "contractValueEur",
    "contractSignedOn",
    "contractStartsOn",
    "contractDurationMonths",
    "jointConcedentOrganizationIds",
    "procedurePublicationNumber",
    "cpvMain",
    "cpvAdditional",
    "estimatedValueEur",
    "awardDecisionNumber",
    "awardDecisionDate",
];

let findProcedureMock: MockInstance<typeof procedureRepository.findById>;
let findPublishedMock: MockInstance<
    typeof procedurePublicationReadOnlyRepository.findPublishedByProcedureId
>;
let requirePermissionsMock: MockInstance<
    typeof authorizationService.requirePermissions
>;

function buildPopulatedProcedure(): Procedure {
    const createResult = Procedure.create({
        concedentOrganizationId,
        concessionName: "Coastal parking concession",
        isAboveEuropeanThreshold: true,
        concedentName: "Кмет на община Тестово",
        jointConcedents: [],
    });
    expectSuccessResult(createResult);
    const procedure = createResult.value.procedure;

    expectSuccessResult(
        procedure.updateDraftBasicData({
            concessionName: "Coastal parking concession",
            concessionSubjectType: ConcessionSubjectType.Construction,
            constructionSubTypes: [ConstructionSubType.NewBuild],
            isSectorActivity: false,
            isReservedConcession: false,
            subjectShortDescription: "A".repeat(60),
            objectShortDescription: "B".repeat(40),
            estimatedValueEur,
            maxDurationMonths: 240,
            durationCanChangeByOffer: false,
            awardCriteria,
            cpvMain,
            cpvAdditional,
            procedureType: ProcedureType.Open,
            euFunded: false,
        }),
    );

    return procedure;
}

function publishedNotice(
    kind: ProcedurePublicationKind,
    formKey: string,
    noticeIdentifier: string,
    publicationNumber: string,
    publishedAt: string,
) {
    return {
        id: createUuid(),
        kind,
        formKey,
        noticeIdentifier,
        publicationNumber,
        publishedAt: new Date(publishedAt),
        stateGazetteIssueNumber: null,
        stateGazetteIssueDate: null,
    };
}

beforeEach(() => {
    findProcedureMock = vi
        .spyOn(procedureRepository, "findById")
        .mockResolvedValue(buildPopulatedProcedure());
    findPublishedMock = vi
        .spyOn(
            procedurePublicationReadOnlyRepository,
            "findPublishedByProcedureId",
        )
        .mockResolvedValue([]);
    requirePermissionsMock = vi
        .spyOn(authorizationService, "requirePermissions")
        .mockResolvedValue(undefined);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("getProcedureAwardNoticeSource", () => {
    describe("success", () => {
        it("exposes the procedure facts the concession has no column for", async () => {
            // Act
            const source = await getProcedureAwardNoticeSource(procedureId);

            // Assert
            expect(source).toEqual({
                procedureType: ProcedureType.Open,
                awardCriteria,
                previousNoticeIdentifier: null,
                previousNoticePublicationNumber: null,
                openingNoticeRegime: null,
            });
        });

        it("exposes no field the concession already holds", async () => {
            // Act
            const source = await getProcedureAwardNoticeSource(procedureId);

            // Assert
            expect(source).not.toBeNull();
            for (const fieldName of concessionOwnedFieldNames) {
                expect(Object.keys(source ?? {})).not.toContain(fieldName);
            }
        });

        // The procedures contract exposes this read to callers outside the
        // module, so it is the last place the permission can still be checked.
        it("requires procedures.manage against the procedure's own concedent", async () => {
            // Act
            await getProcedureAwardNoticeSource(procedureId);

            // Assert
            expect(requirePermissionsMock).toHaveBeenCalledWith({
                organizationId: concedentOrganizationId,
                permissions: { procedures: ["manage"] },
            });
        });

        it("cites the published concession notice rather than a later corrigendum", async () => {
            // Arrange
            findPublishedMock.mockResolvedValue([
                publishedNotice(
                    ProcedurePublicationKind.ConcessionNotice,
                    TedPublicationFormKey.ConcessionNotice,
                    "notice-identifier",
                    "123456-2026",
                    "2026-02-01T09:00:00.000Z",
                ),
                publishedNotice(
                    ProcedurePublicationKind.Corrigendum,
                    TedPublicationFormKey.ConcessionNotice,
                    "corrigendum-identifier",
                    "654321-2026",
                    "2026-03-01T09:00:00.000Z",
                ),
            ]);

            // Act
            const source = await getProcedureAwardNoticeSource(procedureId);

            // Assert
            expect(source?.previousNoticeIdentifier).toBe("notice-identifier");
            expect(source?.previousNoticePublicationNumber).toBe("123456-2026");
        });

        it("reads the light regime off a published prior information notice", async () => {
            // Arrange
            findPublishedMock.mockResolvedValue([
                publishedNotice(
                    ProcedurePublicationKind.ConcessionNotice,
                    TedPublicationFormKey.PriorInformationNotice,
                    "notice-identifier",
                    "123456-2026",
                    "2026-02-01T09:00:00.000Z",
                ),
            ]);

            // Act
            const source = await getProcedureAwardNoticeSource(procedureId);

            // Assert
            expect(source?.openingNoticeRegime).toBe(
                ConcessionNoticeRegime.Light,
            );
        });

        it("reads the standard regime off a published concession notice", async () => {
            // Arrange
            findPublishedMock.mockResolvedValue([
                publishedNotice(
                    ProcedurePublicationKind.ConcessionNotice,
                    TedPublicationFormKey.ConcessionNotice,
                    "notice-identifier",
                    "123456-2026",
                    "2026-02-01T09:00:00.000Z",
                ),
            ]);

            // Act
            const source = await getProcedureAwardNoticeSource(procedureId);

            // Assert
            expect(source?.openingNoticeRegime).toBe(
                ConcessionNoticeRegime.Standard,
            );
        });

        it("reads no regime off a published national notice", async () => {
            // Arrange
            findPublishedMock.mockResolvedValue([
                publishedNotice(
                    ProcedurePublicationKind.ConcessionNotice,
                    BgPublicationFormKey.ProcedureOpeningNotice,
                    "notice-identifier",
                    "123456-2026",
                    "2026-02-01T09:00:00.000Z",
                ),
            ]);

            // Act
            const source = await getProcedureAwardNoticeSource(procedureId);

            // Assert
            expect(source?.openingNoticeRegime).toBeNull();
        });

        it.each([
            BgPublicationFormKey.ProcedureOpeningNotice,
            BgPublicationFormKey.RepeatProcedureNotice,
        ])(
            "cites no previous notice for a procedure opened on the Bulgarian notice %s",
            async (formKey: string) => {
                // Arrange
                findPublishedMock.mockResolvedValue([
                    publishedNotice(
                        ProcedurePublicationKind.ConcessionNotice,
                        formKey,
                        "notice-identifier",
                        "F-000123",
                        "2026-02-01T09:00:00.000Z",
                    ),
                ]);

                // Act
                const source = await getProcedureAwardNoticeSource(procedureId);

                // Assert
                expect(source?.previousNoticeIdentifier).toBeNull();
                expect(source?.previousNoticePublicationNumber).toBeNull();
            },
        );
    });

    describe("failure", () => {
        it("returns null when the procedure no longer exists", async () => {
            // Arrange
            findProcedureMock.mockResolvedValue(null);

            // Act
            const source = await getProcedureAwardNoticeSource(procedureId);

            // Assert
            expect(source).toBeNull();
        });

        it("reads no procedure data once the permission check refuses", async () => {
            // Arrange
            requirePermissionsMock.mockRejectedValue(new Error("forbidden"));

            // Act / Assert
            await expect(
                getProcedureAwardNoticeSource(procedureId),
            ).rejects.toThrow("forbidden");
            expect(findPublishedMock).not.toHaveBeenCalled();
        });

        it("leaves the previous notice unidentified while no notice is published", async () => {
            // Act
            const source = await getProcedureAwardNoticeSource(procedureId);

            // Assert
            expect(source?.previousNoticeIdentifier).toBeNull();
            expect(source?.previousNoticePublicationNumber).toBeNull();
            expect(source?.openingNoticeRegime).toBeNull();
        });
    });
});
