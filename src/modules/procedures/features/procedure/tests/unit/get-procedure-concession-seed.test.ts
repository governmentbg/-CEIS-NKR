import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { toCalendarDate } from "@/building-blocks/domain/calendar-date";
import * as getEffectiveConcessionaireSelectionDecisionModule from "../../../concessionaire-selection-decision/application/get-effective-concessionaire-selection-decision/get-effective-concessionaire-selection-decision";
import { ConcessionaireSelectionDecisionKind } from "../../../concessionaire-selection-decision/domain/concessionaire-selection-decision-kind";
import * as findOpeningNoticeServicesModule from "../../application/get-procedure-concession-seed/find-opening-notice-services";
import { getProcedureConcessionSeed } from "../../application/get-procedure-concession-seed/get-procedure-concession-seed";
import { procedureReadOnlyRepository } from "../../infrastructure/procedure-read-only-repository";
import { procedureRepository } from "../../infrastructure/procedure-repository";

let findByIdMock: MockInstance<typeof procedureRepository.findById>;
let findBasicDataByIdMock: MockInstance<
    typeof procedureReadOnlyRepository.findBasicDataById
>;
let getEffectiveConcessionaireSelectionDecisionMock: MockInstance<
    typeof getEffectiveConcessionaireSelectionDecisionModule.getEffectiveConcessionaireSelectionDecision
>;

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const concedentOrganizationId = "019ee082-0000-7000-a92b-00af505a2bb6";
const updatedByUserId = "019ee082-4000-7000-a92b-04af505a2bb6";
const publicationNumber = "2026/S 100-123456";
const decisionNumber = "RD-42/2026";
const decisionDate = new Date("2026-04-10T21:00:00.000Z");
const settlement = "Sofia";
const municipality = "Sofia-Grad";
const nutsCode = "BG411";
const services = [{ name: "Паркиране", cpvCode: "98351000", priceEur: 1500 }];

function buildProcedure(overrides: Record<string, unknown> = {}) {
    return {
        id: procedureId,
        concedentOrganizationId,
        concessionName: "Tunnel concession",
        isAboveEuropeanThreshold: true,
        concessionSubjectType: "WORKS",
        constructionSubTypes: ["TUNNEL"],
        servicesSubTypes: [],
        subjectShortDescription: "Tunnel",
        objectShortDescription: "Road tunnel",
        concessionTerritory: "Sofia",
        objectSettlement: settlement,
        objectMunicipality: municipality,
        objectNutsCode: nutsCode,
        businessActivities: [{ description: "Civil engineering" }],
        geoLat: 42.7,
        geoLng: 23.3,
        cpvMain: "45234100",
        cpvAdditional: ["45232000"],
        estimatedValueEur: 1000000,
        euFunded: false,
        euProjectInfo: null,
        concedentName: "Министър на регионалното развитие",
        jointConcedents: [],
        maxDurationMonths: 60,
        updatedByUserId,
        ...overrides,
    };
}

function buildDecision(overrides: Record<string, unknown> = {}) {
    return {
        kind: ConcessionaireSelectionDecisionKind.FirstRanked,
        decisionNumber,
        decisionDate,
        concessionValue: 900000,
        awardedParticipant: {
            name: "Tunnel Partners",
            registrationData: "123456789",
            nationality: "BG",
            isGroup: false,
            groupMembers: [],
            groupRepresentative: null,
        },
        ...overrides,
    };
}

beforeEach(() => {
    findByIdMock = vi
        .spyOn(procedureRepository, "findById")
        .mockResolvedValue(buildProcedure() as never);
    findBasicDataByIdMock = vi
        .spyOn(procedureReadOnlyRepository, "findBasicDataById")
        .mockResolvedValue({ publicationNumber } as never);
    getEffectiveConcessionaireSelectionDecisionMock = vi
        .spyOn(
            getEffectiveConcessionaireSelectionDecisionModule,
            "getEffectiveConcessionaireSelectionDecision",
        )
        .mockResolvedValue(buildDecision() as never);
    vi.spyOn(
        findOpeningNoticeServicesModule,
        "findOpeningNoticeServices",
    ).mockResolvedValue(services);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("getProcedureConcessionSeed", () => {
    describe("success", () => {
        it("seeds the concession from the procedure and its awarded concessionaire", async () => {
            // Arrange

            // Act
            const seed = await getProcedureConcessionSeed(procedureId);

            // Assert
            expect(seed).toMatchObject({
                concedentOrganizationId,
                concedentName: "Министър на регионалното развитие",
                jointConcedents: [],
                procedureId,
                procedurePublicationNumber: publicationNumber,
                awardDecisionNumber: decisionNumber,
                awardDecisionDate: toCalendarDate(decisionDate),
                contractValueEur: 900000,
                contractDurationMonths: 60,
                completedByUserId: updatedByUserId,
                placesOfPerformance: [{ settlement, municipality, nutsCode }],
                concessionaireName: "Tunnel Partners",
                awardedParticipantRank:
                    ConcessionaireSelectionDecisionKind.FirstRanked,
                services,
            });
        });

        it("leaves the publication number null when the procedure has no basic data", async () => {
            // Arrange
            findBasicDataByIdMock.mockResolvedValue(null);

            // Act
            const seed = await getProcedureConcessionSeed(procedureId);

            // Assert
            expect(seed?.procedurePublicationNumber).toBeNull();
        });

        it("leaves the award decision number null when the decision carries none", async () => {
            // Arrange
            getEffectiveConcessionaireSelectionDecisionMock.mockResolvedValue(
                buildDecision({ decisionNumber: null }) as never,
            );

            // Act
            const seed = await getProcedureConcessionSeed(procedureId);

            // Assert
            expect(seed?.awardDecisionNumber).toBeNull();
        });

        it("leaves the award decision date null when the decision carries none", async () => {
            // Arrange
            getEffectiveConcessionaireSelectionDecisionMock.mockResolvedValue(
                buildDecision({ decisionDate: null }) as never,
            );

            // Act
            const seed = await getProcedureConcessionSeed(procedureId);

            // Assert
            expect(seed?.awardDecisionDate).toBeNull();
        });

        it("leaves the completing user null when the procedure has no last writer", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(
                buildProcedure({ updatedByUserId: null }) as never,
            );

            // Act
            const seed = await getProcedureConcessionSeed(procedureId);

            // Assert
            expect(seed?.completedByUserId).toBeNull();
        });

        it("hands over no place of performance when the object location is only partly stated", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(
                buildProcedure({ objectNutsCode: null }) as never,
            );

            // Act
            const seed = await getProcedureConcessionSeed(procedureId);

            // Assert
            expect(seed?.placesOfPerformance).toEqual([]);
        });
    });
});
