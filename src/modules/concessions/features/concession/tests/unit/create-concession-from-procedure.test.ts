import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../infrastructure/concession-repository", () => ({
    concessionRepository: {
        findByProcedureId: vi.fn(),
        create: vi.fn(),
    },
}));

vi.mock("@/building-blocks/application-log", () => ({
    applicationLogActorContext: {
        runWithActor: vi.fn(async (_actor: unknown, work: () => unknown) =>
            work(),
        ),
    },
    applicationLogModuleType: { concession: "concession" },
    applicationLogOperationType: { createConcession: "create-concession" },
    logCurrentUserOperation: vi.fn(),
}));

vi.mock("@/modules/procedures/contract", () => ({
    ProcedureCompletedEvent: { type: "procedures.procedure.completed" },
    getProcedureConcessionSeed: vi.fn(),
}));

import {
    applicationLogActorContext,
    logCurrentUserOperation,
} from "@/building-blocks/application-log";
import { getProcedureConcessionSeed } from "@/modules/procedures/contract";
import { CreateConcessionFromProcedure } from "../../application/domain-event-handlers/create-concession-from-procedure";
import { AwardedParticipantRank } from "../../domain/awarded-participant-rank";
import { ConcessionSubjectType } from "../../domain/concession-subject-type";
import { concessionRepository } from "../../infrastructure/concession-repository";

const findByProcedureIdMock = vi.mocked(concessionRepository.findByProcedureId);
const createMock = vi.mocked(concessionRepository.create);
const getProcedureConcessionSeedMock = vi.mocked(getProcedureConcessionSeed);
const logOperationMock = vi.mocked(logCurrentUserOperation);
const runWithActorMock = vi.mocked(applicationLogActorContext.runWithActor);

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb7";
const completedByUserId = "019ee082-1de6-7000-a92b-01af505a2bb8";
const concedentOrganizationId = "019ee082-1de6-7000-a92b-01af505a2bb9";
const concessionName = "Концесия за морски плаж Централен";

function buildEvent() {
    return {
        type: "procedures.procedure.completed",
        payload: { procedureId },
    } as never;
}

function buildSeed(overrides: { completedByUserId?: string | null } = {}) {
    return {
        concedentOrganizationId,
        procedureId,
        procedurePublicationNumber: "1127-371/11.07.2025",
        concessionName,
        concedentName: "Кмет на община Варна",
        isAboveEuropeanThreshold: true,
        concessionSubjectType: ConcessionSubjectType.Services,
        constructionSubTypes: [],
        servicesSubTypes: ["BUSINESS"],
        subjectShortDescription: null,
        objectShortDescription: null,
        concessionTerritory: null,
        placesOfPerformance: [],
        businessActivities: [],
        geoLat: null,
        geoLng: null,
        awardDecisionNumber: null,
        awardDecisionDate: null,
        awardedParticipantRank: AwardedParticipantRank.FirstRanked,
        mainCpvCode: null,
        additionalCpvCodes: [],
        estimatedValueEur: null,
        services: [],
        euFundedProject: false,
        euProjectInformation: null,
        concessionaireName: null,
        concessionaireRegistrationData: null,
        concessionaireNationality: null,
        concessionaireIsGroup: false,
        concessionaireGroupMembers: [],
        concessionaireGroupRepresentative: null,
        contractValueEur: null,
        contractDurationMonths: null,
        jointConcedents: [],
        completedByUserId: null,
        ...overrides,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    findByProcedureIdMock.mockResolvedValue(null);
});

describe("CreateConcessionFromProcedure", () => {
    describe("success", () => {
        it("creates the concession without an audit entry when the procedure has no recorded completer", async () => {
            // Arrange
            getProcedureConcessionSeedMock.mockResolvedValue(
                buildSeed({ completedByUserId: null }) as never,
            );

            // Act
            await CreateConcessionFromProcedure.handle(buildEvent());

            // Assert
            expect(createMock).toHaveBeenCalledTimes(1);
            const created = createMock.mock.calls[0]?.[0];
            expect(created?.procedureId).toBe(procedureId);
            expect(created?.concessionName).toBe(concessionName);
            expect(created?.concedentName).toBe("Кмет на община Варна");
            expect(runWithActorMock).not.toHaveBeenCalled();
            expect(logOperationMock).not.toHaveBeenCalled();
        });

        it("records the creation in the audit trail under the operator who completed the procedure", async () => {
            // Arrange
            getProcedureConcessionSeedMock.mockResolvedValue(
                buildSeed({ completedByUserId }) as never,
            );

            // Act
            await CreateConcessionFromProcedure.handle(buildEvent());

            // Assert
            const created = createMock.mock.calls[0]?.[0];
            expect(runWithActorMock).toHaveBeenCalledWith(
                { userId: completedByUserId, ipAddress: null },
                expect.any(Function),
            );
            expect(logOperationMock).toHaveBeenCalledWith({
                moduleType: "concession",
                operationType: "create-concession",
                context: { concessionId: created?.id, procedureId },
            });
        });

        it("does nothing when a concession already exists for the procedure", async () => {
            // Arrange
            findByProcedureIdMock.mockResolvedValue({
                id: concessionId,
            } as never);
            getProcedureConcessionSeedMock.mockResolvedValue(
                buildSeed({ completedByUserId }) as never,
            );

            // Act
            await CreateConcessionFromProcedure.handle(buildEvent());

            // Assert
            expect(createMock).not.toHaveBeenCalled();
            expect(logOperationMock).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("throws when the procedure produced no seed to create a concession from", async () => {
            // Arrange
            getProcedureConcessionSeedMock.mockResolvedValue(null);

            // Act
            const handled = CreateConcessionFromProcedure.handle(buildEvent());

            // Assert
            await expect(handled).rejects.toThrow(
                `Procedure ${procedureId} completed without data to seed a concession from.`,
            );
            expect(createMock).not.toHaveBeenCalled();
        });

        it("throws when the seed does not make a valid concession", async () => {
            // Arrange
            const tooShortName = "Кратко";
            getProcedureConcessionSeedMock.mockResolvedValue({
                ...buildSeed({ completedByUserId }),
                concessionName: tooShortName,
            } as never);

            // Act
            const handled = CreateConcessionFromProcedure.handle(buildEvent());

            // Assert
            await expect(handled).rejects.toThrow(
                `Failed to create the concession of procedure ${procedureId}`,
            );
            expect(createMock).not.toHaveBeenCalled();
            expect(logOperationMock).not.toHaveBeenCalled();
        });
    });
});
